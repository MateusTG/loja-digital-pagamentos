import { db } from '../prisma/db';
import { env } from '../config/env';
import { paymentGateway } from '../gateways';
import type { GatewayPayment, PaymentGateway, PaymentMethod, SimulatedOutcome } from '../gateways/payment.gateway';
import { AppError, ConflictError, NotFoundError } from '../lib/error';
import {
  canTransition,
  expiresAt,
  isExpired,
  orderStatusFor,
  paymentStatusFromGateway,
  type OrderStatus,
  type PaymentEventSource,
  type PaymentStatus,
} from './payment-status';

export type CreatePaymentInput = {
  productId: string;
  method: PaymentMethod;
};

type PaymentRow = {
  id: string;
  orderId: string;
  gatewayId: string;
  method: string;
  status: PaymentStatus;
  pixCode: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type ProductSummary = { id: string; name: string; imageUrl: string };

type OrderRow = { id: string; userId: string; amountCents: number; status: OrderStatus; product: ProductSummary };

type EventRow = { fromStatus: PaymentStatus; toStatus: PaymentStatus; source: PaymentEventSource; createdAt: Date };

/** O que a API devolve. Nunca o rawResponse (auditoria interna) nem o gatewayId. */
const toResponse = (payment: PaymentRow, order: OrderRow, events?: EventRow[]) => ({
  id: payment.id,
  orderId: payment.orderId,
  status: payment.status,
  orderStatus: order.status,
  method: payment.method,
  amountCents: order.amountCents,
  // O código Pix só faz sentido enquanto dá para pagar.
  pixCode: payment.status === 'PENDING' ? payment.pixCode : null,
  expiresAt: expiresAt(payment.createdAt, env.PAYMENT_EXPIRATION_MINUTES),
  product: { id: order.product.id, name: order.product.name, imageUrl: order.product.imageUrl },
  createdAt: payment.createdAt,
  updatedAt: payment.updatedAt,
  ...(events ? { events: events.map(({ fromStatus, toStatus, source, createdAt }) => ({ fromStatus, toStatus, source, createdAt })) } : {}),
});

export type PaymentResponse = ReturnType<typeof toResponse>;

export class PaymentService {
  // O gateway é injetável para facilitar os testes.
  constructor(private readonly gateway: PaymentGateway = paymentGateway) {}

  /**
   * Cria o pedido e a cobrança no gateway.
   * O valor vem SEMPRE do produto no banco, nunca do cliente.
   */
  async createPayment(userId: string, { productId, method }: CreatePaymentInput): Promise<PaymentResponse> {
    const product = await db.orm.public.Product.where({ id: productId }).first();
    if (!product || !product.active) {
      throw new NotFoundError('Produto');
    }

    const order = await db.orm.public.Order.create({
      userId,
      productId: product.id,
      amountCents: product.priceCents,
      status: 'PENDING',
    });

    // A chamada ao gateway fica FORA da transação: não segura conexão do banco esperando a rede.
    let charge: GatewayPayment;
    try {
      charge = await this.gateway.createPayment({ amountCents: order.amountCents, reference: order.id, method });
    } catch (error) {
      await db.orm.public.Order.where({ id: order.id }).update({ status: 'FAILED' });
      throw error;
    }

    const status = paymentStatusFromGateway(charge.status);
    try {
      const payment = await db.transaction(async (tx) => {
        const created = await tx.orm.public.Payment.create({
          orderId: order.id,
          gatewayId: charge.gatewayId,
          method,
          status,
          pixCode: charge.pixCode,
          rawResponse: charge.raw as never,
        });
        await tx.orm.public.PaymentEvent.create({
          paymentId: created.id,
          fromStatus: 'PENDING',
          toStatus: status,
          source: 'SYSTEM',
        });
        if (status !== 'PENDING') {
          await tx.orm.public.Order.where({ id: order.id }).update({ status: orderStatusFor(status) });
        }
        return created;
      });
      return toResponse(payment, { ...order, status: orderStatusFor(status), product });
    } catch (error) {
      // A cobrança existe no gateway mas não no banco: precisa de conciliação manual.
      console.error(`[payment] cobrança ${charge.gatewayId} criada no gateway, mas falhou ao salvar (pedido ${order.id})`);
      throw error;
    }
  }

  /**
   * Busca o pagamento do usuário. Se ainda estiver pendente:
   * - passou do prazo do Pix -> expira;
   * - senão consulta o gateway (polling) e atualiza se o status mudou.
   */
  async getPayment(userId: string, paymentId: string): Promise<PaymentResponse> {
    let { payment, order } = await this.loadOwned(userId, paymentId);

    if (payment.status === 'PENDING') {
      if (isExpired(payment.createdAt, env.PAYMENT_EXPIRATION_MINUTES)) {
        payment = await this.updateStatus(payment.id, 'EXPIRED', 'SYSTEM');
      } else {
        payment = await this.pollGateway(payment);
      }
    }

    const fresh = await this.loadOrder(payment.orderId);
    order = fresh ?? order;
    const events = await db.orm.public.PaymentEvent.where({ paymentId: payment.id })
      .orderBy((e) => e.createdAt.asc())
      .all();
    return toResponse(payment, order, events);
  }

  /** Histórico de transações do usuário (mais recentes primeiro). */
  async listPayments(userId: string): Promise<PaymentResponse[]> {
    const orders = await db.orm.public.Order.where({ userId })
      .include('product')
      .include('payments', (payments) => payments.orderBy((p) => p.createdAt.desc()))
      .orderBy((o) => o.createdAt.desc())
      .limit(100)
      .all();

    return orders.flatMap((order) => order.payments.map((payment) => toResponse(payment, order)));
  }

  /** O cliente desiste de um Pix pendente. */
  async cancelPayment(userId: string, paymentId: string): Promise<PaymentResponse> {
    const { payment } = await this.loadOwned(userId, paymentId);
    this.assertPending(payment);

    const remote = await this.gateway.cancelPayment(payment.gatewayId);
    await this.updateStatus(payment.id, paymentStatusFromGateway(remote.status), 'SYSTEM', remote.raw);
    return this.getPayment(userId, paymentId);
  }

  /**
   * Sandbox: força aprovação/recusa no gateway (no Juntos Se Faz, POST /payments/:id/approve|decline),
   * simulando o cliente pagando o Pix. Em produção isso chegaria pelo webhook.
   */
  async simulatePayment(userId: string, paymentId: string, outcome: SimulatedOutcome): Promise<PaymentResponse> {
    const { payment } = await this.loadOwned(userId, paymentId);
    this.assertPending(payment);

    const remote = await this.gateway.simulate(payment.gatewayId, outcome);
    await this.updateStatus(payment.id, paymentStatusFromGateway(remote.status), 'SIMULATION', remote.raw);
    return this.getPayment(userId, paymentId);
  }

  /**
   * ÚNICO lugar que muda o status do pagamento (e do pedido), registrando o PaymentEvent.
   * Usado pelo polling, webhook, simulação e expiração.
   * Idempotente: o mesmo status de novo não faz nada. Transição inválida (ex.: APPROVED -> PENDING)
   * é ignorada, para nunca regredir o status por um evento atrasado ou repetido.
   */
  async updateStatus(paymentId: string, next: PaymentStatus, source: PaymentEventSource, raw?: unknown): Promise<PaymentRow> {
    return db.transaction(async (tx) => {
      // Trava a linha: polling e webhook podem chegar ao mesmo tempo.
      const current = await tx.orm.public.Payment.where({ id: paymentId }).forUpdate().first();
      if (!current) throw new NotFoundError('Pagamento');

      if (current.status === next) return current;
      if (!canTransition(current.status, next)) {
        console.warn(`[payment] transição ignorada ${current.status} -> ${next} (pagamento ${paymentId}, origem ${source})`);
        return current;
      }

      const saved = await tx.orm.public.Payment.where({ id: paymentId }).update({
        status: next,
        ...(raw === undefined ? {} : { rawResponse: raw as never }),
      });
      if (!saved) throw new AppError(500, 'PAYMENT_UPDATE_FAILED', 'Não foi possível atualizar o pagamento');
      await tx.orm.public.PaymentEvent.create({ paymentId, fromStatus: current.status, toStatus: next, source });
      await tx.orm.public.Order.where({ id: current.orderId }).update({ status: orderStatusFor(next) });
      return saved;
    });
  }

  // ---- auxiliares ----

  /** Consulta o gateway. Se ele estiver fora do ar, devolve o que temos no banco em vez de falhar. */
  private async pollGateway(payment: PaymentRow): Promise<PaymentRow> {
    let remote: GatewayPayment;
    try {
      remote = await this.gateway.getPayment(payment.gatewayId);
    } catch (error) {
      console.warn(`[payment] falha ao consultar o gateway para ${payment.id}; usando o status local`, (error as Error).message);
      return payment;
    }
    const next = paymentStatusFromGateway(remote.status);
    if (next === payment.status) return payment;
    return this.updateStatus(payment.id, next, 'POLLING', remote.raw);
  }

  private assertPending(payment: PaymentRow) {
    if (payment.status !== 'PENDING') {
      throw new ConflictError('PAYMENT_NOT_PENDING', 'Este pagamento não está mais pendente');
    }
  }

  private async loadOrder(orderId: string): Promise<OrderRow | null> {
    return db.orm.public.Order.where({ id: orderId }).include('product').first();
  }

  /** Carrega o pagamento garantindo que pertence ao usuário. */
  private async loadOwned(userId: string, paymentId: string): Promise<{ payment: PaymentRow; order: OrderRow }> {
    const payment = await db.orm.public.Payment.where({ id: paymentId }).first();
    const order = payment && (await this.loadOrder(payment.orderId));
    // Pagamento de outro usuário responde 404 (e não 403), para não revelar que o id existe (IDOR).
    if (!payment || !order || order.userId !== userId) {
      throw new NotFoundError('Pagamento');
    }
    return { payment, order };
  }
}

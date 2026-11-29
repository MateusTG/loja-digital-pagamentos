/**
 * Contrato que QUALQUER gateway precisa cumprir. O resto da aplicação só conhece esta interface
 * (padrão Adapter): trocar ou adicionar um gateway (ex.: Pagsmile) não muda os services.
 */

/** Status normalizados (em maiúsculas). O Juntos Se Faz escreve "cancelled", com dois L. */
export const GATEWAY_STATUSES = ['PENDING', 'APPROVED', 'DECLINED', 'FAILED', 'CANCELLED', 'REFUNDED', 'EXPIRED'] as const;
export type GatewayStatus = (typeof GATEWAY_STATUSES)[number];

export type PaymentMethod = 'pix';

/** Desfechos que o sandbox permite forçar. */
export type SimulatedOutcome = 'approved' | 'declined';

export type GatewayPayment = {
  gatewayId: string;
  status: GatewayStatus;
  pixCode: string | null;
  raw: unknown; // resposta original, salva em rawResponse (auditoria)
};

export type CreatePaymentInput = {
  amountCents: number;
  reference: string; // id do pedido no nosso sistema
  method: PaymentMethod;
};

export interface PaymentGateway {
  readonly name: string;
  createPayment(input: CreatePaymentInput): Promise<GatewayPayment>;
  getPayment(gatewayId: string): Promise<GatewayPayment>;
  cancelPayment(gatewayId: string): Promise<GatewayPayment>;
  /** Sandbox: força o pagamento a ser aprovado ou recusado (simula o cliente pagando o Pix). */
  simulate(gatewayId: string, outcome: SimulatedOutcome): Promise<GatewayPayment>;
}

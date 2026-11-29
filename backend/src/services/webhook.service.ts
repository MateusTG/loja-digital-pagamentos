import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env';
import { db } from '../prisma/db';
import { AppError, NotFoundError, UnauthorizedError } from '../lib/error';
import { webhookSchema } from '../schemas/webhook.schema';
import { PaymentService } from './payment.service';
import { mapGatewayStatus } from './payment-status';

/** Assina um corpo com HMAC-SHA256 (hex). Exportado para testes e para gerar eventos de exemplo. */
export function signWebhookBody(rawBody: Buffer | string, secret = env.WEBHOOK_SECRET): string {
    return createHmac('sha256', secret).update(rawBody).digest('hex');
}

export class WebhookService {
    constructor(private readonly paymentService = new PaymentService()) {}

    /**
     * Confere a assinatura HMAC-SHA256 (hex) do corpo cru.
     * Precisa ser o corpo em bytes, exatamente como chegou: reserializar o JSON muda a assinatura.
     */
    verifySignature(rawBody: Buffer, signature: string | undefined): boolean {
        if (!signature) return false;
        const expected = Buffer.from(signWebhookBody(rawBody));
        const received = Buffer.from(signature.trim().toLowerCase());
        // timingSafeEqual lança erro se os tamanhos forem diferentes.
        if (expected.length !== received.length) return false;
        return timingSafeEqual(expected, received);
    }

    async handle(rawBody: Buffer, signature: string | undefined): Promise<void> {
        if (!this.verifySignature(rawBody, signature)) {
            throw new UnauthorizedError('Assinatura inválida');
        }

        let json: unknown;
        try {
            json = JSON.parse(rawBody.toString('utf8'));
        } catch {
            throw new AppError(400, 'INVALID_JSON', 'Corpo do webhook não é um JSON válido');
        }
        const { gatewayId, status } = webhookSchema.parse(json); // ZodError vira 400 no error-handler

        const payment = await db.orm.public.Payment.where({ gatewayId }).first();
        if (!payment) {
            throw new NotFoundError('Pagamento');
        }

        // Idempotente: o mesmo evento repetido (o gateway reenvia em caso de falha) não muda nada.
        await this.paymentService.updateStatus(payment.id, mapGatewayStatus(status), 'WEBHOOK', json);
    }
}

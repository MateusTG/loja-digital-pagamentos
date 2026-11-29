import { z } from 'zod';

// Sem "amount": o valor vem SEMPRE do produto no banco, nunca do cliente.
export const createPaymentSchema = z.object({
    productId: z.uuid('produto inválido'),
    method: z.literal('pix').default('pix'),
});

export const paymentIdParamSchema = z.object({
    paymentId: z.uuid('id inválido'),
});

/** Só no sandbox: força o desfecho do pagamento para a demonstração. */
export const simulatePaymentSchema = z.object({
    outcome: z.enum(['approved', 'declined']),
});

export type CreatePaymentBody = z.infer<typeof createPaymentSchema>;
export type SimulatePaymentBody = z.infer<typeof simulatePaymentSchema>;

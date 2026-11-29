import { z } from 'zod';

/**
 * Contrato do webhook definido por nós: a documentação do Juntos Se Faz não especifica
 * o formato do evento. Os status seguem os que a API do gateway devolve (minúsculos).
 */
export const webhookSchema = z.object({
    gatewayId: z.string().min(1).max(200),
    status: z.enum(['pending', 'approved', 'declined', 'failed', 'cancelled', 'refunded', 'expired']),
});

export type WebhookPayload = z.infer<typeof webhookSchema>;

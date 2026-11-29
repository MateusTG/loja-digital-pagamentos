import { z } from 'zod';

export const productIdParamSchema = z.object({
    id: z.uuid('id inválido'),
});

export const createProductSchema = z.object({
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().min(10).max(2000),
    // Centavos: R$ 49,90 = 4990. Limite superior evita valores absurdos por engano.
    priceCents: z.number().int('use centavos (inteiro)').positive().max(10_000_000),
    imageUrl: z.url(),
    active: z.boolean().default(true),
});

export const updateProductSchema = createProductSchema
    .partial()
    .refine((data) => Object.keys(data).length > 0, 'informe ao menos um campo');

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

import { z } from 'zod';

export const registerSchema = z.object({
    name: z.string().trim().min(2, 'mínimo de 2 caracteres').max(100),
    email: z.email('e-mail inválido').trim().toLowerCase(),
    password: z.string().min(8, 'mínimo de 8 caracteres').max(72),
    phoneNumber: z
        .string()
        .trim()
        .regex(/^\+?[\d\s()-]{10,20}$/, 'telefone inválido')
        .optional(),
});

export const loginSchema = z.object({
    email: z.email('e-mail inválido').trim().toLowerCase(),
    // No login não repetimos a regra de tamanho: só exigimos que venha algo.
    password: z.string().min(1, 'informe a senha'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

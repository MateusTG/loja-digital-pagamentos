import 'dotenv/config';
import { z } from 'zod';
import { resolveDatabaseUrl } from './database-url';

/**
 * Todas as variáveis de ambiente passam por aqui. Se algo estiver faltando ou inválido,
 * a API nem sobe (falha rápido), em vez de quebrar no meio de um pagamento.
 */
const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3333),
    // Vem de DATABASE_URL ou é montada a partir de POSTGRES_USER/PASSWORD/DB/HOST/PORT.
    DATABASE_URL: z.url('defina DATABASE_URL ou POSTGRES_USER, POSTGRES_PASSWORD e POSTGRES_DB'),

    JWT_SECRET: z.string().min(32, 'use pelo menos 32 caracteres'),
    // Formato aceito pelo jsonwebtoken: "15m", "1h", "7d"...
    JWT_EXPIRES_IN: z.string().regex(/^\d+[smhd]$/, 'use o formato 15m, 1h, 7d').default('1d'),

    GATEWAY_MODE: z.enum(['mock', 'juntosefaz']).default('mock'),
    JUNTOSEFAZ_BASE_URL: z.url().default('https://www.juntosefaz.com.br/gateway/api/v1'),
    JUNTOSEFAZ_TOKEN: z.string().optional(),
    WEBHOOK_SECRET: z.string().min(32, 'use pelo menos 32 caracteres'),

    // Lista separada por vírgula: "http://localhost:5173,http://127.0.0.1:5173"
    CORS_ORIGIN: z
      .string()
      .default('http://localhost:5173')
      .transform((value) => value.split(',').map((origin) => origin.trim()).filter(Boolean)),

    // Tempo que o Pix fica válido antes de expirar.
    PAYMENT_EXPIRATION_MINUTES: z.coerce.number().int().positive().default(30),
  })
  .superRefine((e, ctx) => {
    if (e.GATEWAY_MODE === 'juntosefaz' && !e.JUNTOSEFAZ_TOKEN) {
      ctx.addIssue({ code: 'custom', path: ['JUNTOSEFAZ_TOKEN'], message: 'obrigatório no modo juntosefaz' });
    }
  });

const parsed = envSchema.safeParse({ ...process.env, DATABASE_URL: resolveDatabaseUrl() });

if (!parsed.success) {
  // Mostra só o nome da variável e o problema, nunca o valor (pode ser um segredo).
  const problems = parsed.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`).join('\n');
  console.error(`Variáveis de ambiente inválidas:\n${problems}`);
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;

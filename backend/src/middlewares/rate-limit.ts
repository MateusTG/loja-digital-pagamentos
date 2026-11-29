import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

const common = {
    standardHeaders: 'draft-8' as const,
    legacyHeaders: false,
    // Nos testes automatizados o limite atrapalharia (muitas requisições seguidas do mesmo IP).
    skip: () => env.NODE_ENV === 'test',
};

/** Login e cadastro: dificulta força bruta de senha. */
export const authLimiter = rateLimit({
    ...common,
    windowMs: 15 * 60 * 1000,
    limit: 20,
    message: { error: 'TOO_MANY_REQUESTS', message: 'Muitas tentativas. Tente novamente em alguns minutos.' },
});

/** Criação de pagamento: o gateway limita a 120 req/min, então nos protegemos antes. */
export const paymentLimiter = rateLimit({
    ...common,
    windowMs: 60 * 1000,
    limit: 20,
    message: { error: 'TOO_MANY_REQUESTS', message: 'Muitas requisições de pagamento. Aguarde um instante.' },
});

/** Limite geral da API. */
export const globalLimiter = rateLimit({
    ...common,
    windowMs: 60 * 1000,
    limit: 300,
    message: { error: 'TOO_MANY_REQUESTS', message: 'Muitas requisições. Aguarde um instante.' },
});

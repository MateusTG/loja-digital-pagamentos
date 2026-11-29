import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import { z } from 'zod';
import { env } from './config/env';
import { openApiDocument } from './docs/openapi';
import { apiRoutes } from './routes';
import { webhookRoutes } from './routes/webhook.route';
import { globalLimiter } from './middlewares/rate-limit';
import { errorHandler, notFoundHandler } from './middlewares/error-handler';

// Mensagens de validação padrão do Zod em português.
z.config(z.locales.pt());

/** Monta o app sem chamar listen(): é isso que permite testar a API com o Supertest. */
export function createApp() {
    const app = express();

    app.disable('x-powered-by');
    // Atrás de um proxy (Docker/nginx/Render), o IP real vem no X-Forwarded-For (usado pelo rate limit).
    app.set('trust proxy', 1);

    app.use(helmet());
    app.use(cors({ origin: env.CORS_ORIGIN }));
    app.use(globalLimiter);

    app.get('/health', (_req, res) => {
        res.json({ status: 'ok', gateway: env.GATEWAY_MODE });
    });

    // Documentação da API (Swagger UI) e a especificação em JSON.
    app.get('/docs.json', (_req, res) => {
        res.json(openApiDocument);
    });
    app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument, { customSiteTitle: 'Loja Digital — API' }));

    // Webhook ANTES do express.json(): ele precisa do corpo cru (Buffer) para validar o HMAC.
    app.use('/api/webhooks', webhookRoutes);

    app.use(express.json({ limit: '10kb' }));
    app.use('/api', apiRoutes);

    app.use(notFoundHandler);
    app.use(errorHandler); // sempre por último

    return app;
}

export default createApp();

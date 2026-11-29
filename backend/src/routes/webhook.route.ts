import express, { Router } from 'express';
import { WebhookController } from '../controllers/webhook.controller';

/**
 * Montado ANTES do express.json() no app.ts: o HMAC é calculado sobre o corpo cru.
 * Sem o middleware authenticate: quem chama é o gateway, e a autenticação é a assinatura.
 */
export const webhookRoutes = Router();

webhookRoutes.post('/payment', express.raw({ type: 'application/json', limit: '32kb' }), WebhookController.handle);

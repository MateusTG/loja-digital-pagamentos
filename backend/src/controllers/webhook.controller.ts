import type { Request, Response } from 'express';
import { WebhookService } from '../services/webhook.service';

const webhookService = new WebhookService();

export class WebhookController {
    static async handle(req: Request, res: Response) {
        // Com express.raw, req.body é um Buffer. Sem Content-Type: application/json ele não é lido
        // e vira um objeto vazio: tratamos como corpo vazio, e a assinatura não vai bater.
        const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
        await webhookService.handle(rawBody, req.header('x-signature'));
        res.status(200).json({ received: true });
    }
}

import { afterAll, describe, expect, it, vi } from 'vitest';
import { db } from '../../src/prisma/db';
import { signWebhookBody } from '../../src/services/webhook.service';
import { api, auth, createProduct, registerCustomer } from './helpers';

afterAll(() => db.close());

/** Cria um pagamento e devolve também o gatewayId (que a API não expõe ao cliente). */
async function pendingPayment() {
    const { token } = await registerCustomer();
    const product = await createProduct();
    const res = await api().post('/api/payments').set(auth(token)).send({ productId: product.id }).expect(201);
    const row = await db.orm.public.Payment.where({ id: res.body.id }).first();
    return { token, paymentId: res.body.id as string, gatewayId: row!.gatewayId };
}

function sendWebhook(payload: unknown, signature?: string) {
    const body = JSON.stringify(payload);
    return api()
        .post('/api/webhooks/payment')
        .set('Content-Type', 'application/json')
        .set('X-Signature', signature ?? signWebhookBody(body))
        .send(body);
}

describe('Webhook', () => {
    it('aprova o pagamento com assinatura válida', async () => {
        const { token, paymentId, gatewayId } = await pendingPayment();

        await sendWebhook({ gatewayId, status: 'approved' }).expect(200, { received: true });

        const res = await api().get(`/api/payments/${paymentId}`).set(auth(token)).expect(200);
        expect(res.body).toMatchObject({ status: 'APPROVED', orderStatus: 'PAID' });
        expect(res.body.events.at(-1)).toMatchObject({ toStatus: 'APPROVED', source: 'WEBHOOK' });
    });

    it('rejeita assinatura inválida ou ausente (401) sem mudar nada', async () => {
        const { token, paymentId, gatewayId } = await pendingPayment();

        await sendWebhook({ gatewayId, status: 'approved' }, 'assinatura-falsa').expect(401);
        await api().post('/api/webhooks/payment').set('Content-Type', 'application/json').send({ gatewayId, status: 'approved' }).expect(401);

        const res = await api().get(`/api/payments/${paymentId}`).set(auth(token)).expect(200);
        expect(res.body.status).toBe('PENDING');
    });

    it('é idempotente: o mesmo evento duas vezes gera um único registro', async () => {
        const { gatewayId, paymentId } = await pendingPayment();

        await sendWebhook({ gatewayId, status: 'approved' }).expect(200);
        await sendWebhook({ gatewayId, status: 'approved' }).expect(200);

        const events = await db.orm.public.PaymentEvent.where({ paymentId }).all();
        expect(events.filter((e) => e.toStatus === 'APPROVED')).toHaveLength(1);
    });

    it('ignora evento atrasado que faria o status regredir', async () => {
        const { token, gatewayId, paymentId } = await pendingPayment();
        vi.spyOn(console, 'warn').mockImplementation(() => {});

        await sendWebhook({ gatewayId, status: 'approved' }).expect(200);
        await sendWebhook({ gatewayId, status: 'pending' }).expect(200);

        const res = await api().get(`/api/payments/${paymentId}`).set(auth(token)).expect(200);
        expect(res.body.status).toBe('APPROVED');
    });

    it('valida o corpo (400) e cobrança desconhecida (404)', async () => {
        await sendWebhook({ gatewayId: 'x', status: 'paid' }).expect(400);
        await sendWebhook({ gatewayId: 'nao-existe', status: 'approved' }).expect(404);
    });
});

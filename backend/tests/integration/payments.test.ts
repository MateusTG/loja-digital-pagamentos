import { afterAll, describe, expect, it, vi } from 'vitest';
import { db } from '../../src/prisma/db';
import { GatewayError } from '../../src/lib/error';
import { MockGateway } from '../../src/gateways/mock.gateway';
import { PaymentService } from '../../src/services/payment.service';
import { api, auth, createProduct, registerCustomer } from './helpers';

afterAll(() => db.close());

async function createPayment(token: string, productId: string) {
    const res = await api().post('/api/payments').set(auth(token)).send({ productId }).expect(201);
    return res.body as { id: string; orderId: string; status: string; pixCode: string | null; amountCents: number };
}

describe('Pagamentos', () => {
    it('cria um Pix pendente com o preço do banco (ignora valor enviado pelo cliente)', async () => {
        const { token } = await registerCustomer();
        const product = await createProduct({ priceCents: 4990 });

        const res = await api()
            .post('/api/payments')
            .set(auth(token))
            .send({ productId: product.id, amountCents: 1, amount: 0.01 })
            .expect(201);

        expect(res.body).toMatchObject({ status: 'PENDING', orderStatus: 'PENDING', method: 'pix', amountCents: 4990 });
        expect(res.body.pixCode).toBeTruthy();
        expect(res.body).not.toHaveProperty('rawResponse');
        expect(res.body).not.toHaveProperty('gatewayId');
    });

    it('valida a entrada e exige login', async () => {
        const { token } = await registerCustomer();
        const product = await createProduct();
        await api().post('/api/payments').send({ productId: product.id }).expect(401);
        await api().post('/api/payments').set(auth(token)).send({ productId: 'abc' }).expect(400);
        await api().post('/api/payments').set(auth(token)).send({ productId: product.id, method: 'boleto' }).expect(400);
        await api()
            .post('/api/payments')
            .set(auth(token))
            .send({ productId: '00000000-0000-4000-8000-000000000000' })
            .expect(404);
    });

    it('não deixa comprar produto inativo', async () => {
        const { token } = await registerCustomer();
        const product = await createProduct({ active: false });
        await api().post('/api/payments').set(auth(token)).send({ productId: product.id }).expect(404);
    });

    it('simula a aprovação: pedido vira PAID, Pix some e a linha do tempo registra', async () => {
        const { token } = await registerCustomer();
        const product = await createProduct();
        const payment = await createPayment(token, product.id);

        const approved = await api()
            .post(`/api/payments/${payment.id}/simulate`)
            .set(auth(token))
            .send({ outcome: 'approved' })
            .expect(200);
        expect(approved.body).toMatchObject({ status: 'APPROVED', orderStatus: 'PAID', pixCode: null });

        const detail = await api().get(`/api/payments/${payment.id}`).set(auth(token)).expect(200);
        expect(detail.body.events.map((e: { toStatus: string; source: string }) => [e.toStatus, e.source])).toEqual([
            ['PENDING', 'SYSTEM'],
            ['APPROVED', 'SIMULATION'],
        ]);

        // Não dá para simular de novo nem cancelar um pagamento que não está pendente.
        await api().post(`/api/payments/${payment.id}/simulate`).set(auth(token)).send({ outcome: 'declined' }).expect(409);
        await api().post(`/api/payments/${payment.id}/cancel`).set(auth(token)).expect(409);
    });

    it('simula a recusa', async () => {
        const { token } = await registerCustomer();
        const payment = await createPayment(token, (await createProduct()).id);
        const res = await api().post(`/api/payments/${payment.id}/simulate`).set(auth(token)).send({ outcome: 'declined' }).expect(200);
        expect(res.body).toMatchObject({ status: 'DECLINED', orderStatus: 'FAILED' });
    });

    it('cancela um Pix pendente', async () => {
        const { token } = await registerCustomer();
        const payment = await createPayment(token, (await createProduct()).id);
        const res = await api().post(`/api/payments/${payment.id}/cancel`).set(auth(token)).expect(200);
        expect(res.body).toMatchObject({ status: 'CANCELED', orderStatus: 'CANCELED' });
    });

    it('um usuário não vê o pagamento de outro (404, sem revelar que existe)', async () => {
        const owner = await registerCustomer();
        const intruder = await registerCustomer();
        const payment = await createPayment(owner.token, (await createProduct()).id);

        await api().get(`/api/payments/${payment.id}`).set(auth(intruder.token)).expect(404);
        await api().post(`/api/payments/${payment.id}/simulate`).set(auth(intruder.token)).send({ outcome: 'approved' }).expect(404);
        await api().post(`/api/payments/${payment.id}/cancel`).set(auth(intruder.token)).expect(404);

        const history = await api().get('/api/payments').set(auth(intruder.token)).expect(200);
        expect(history.body).toEqual([]);
    });

    it('lista o histórico do usuário, mais recente primeiro', async () => {
        const { token } = await registerCustomer();
        const product = await createProduct();
        const first = await createPayment(token, product.id);
        const second = await createPayment(token, product.id);

        const res = await api().get('/api/payments').set(auth(token)).expect(200);
        expect(res.body.map((p: { id: string }) => p.id)).toEqual([second.id, first.id]);
        expect(res.body[0].product).toMatchObject({ id: product.id, name: product.name });
    });

    it('expira o Pix pendente depois do prazo', async () => {
        const { token } = await registerCustomer();
        const payment = await createPayment(token, (await createProduct()).id);
        // Volta o relógio do pagamento em 31 minutos (o prazo padrão é 30).
        await db.orm.public.Payment.where({ id: payment.id }).update({ createdAt: new Date(Date.now() - 31 * 60_000) });

        const res = await api().get(`/api/payments/${payment.id}`).set(auth(token)).expect(200);
        expect(res.body).toMatchObject({ status: 'EXPIRED', orderStatus: 'FAILED', pixCode: null });
    });

    it('se o gateway falha ao criar a cobrança, o pedido fica FAILED e o erro sobe', async () => {
        const { userId } = await registerCustomer();
        const product = await createProduct();
        const failingGateway = new MockGateway();
        vi.spyOn(failingGateway, 'createPayment').mockRejectedValue(
            new GatewayError(503, 'GATEWAY_UNAVAILABLE', 'Gateway de pagamento indisponível'),
        );

        const service = new PaymentService(failingGateway);
        await expect(service.createPayment(userId, { productId: product.id, method: 'pix' })).rejects.toMatchObject({
            code: 'GATEWAY_UNAVAILABLE',
        });

        const orders = await db.orm.public.Order.where({ userId }).all();
        expect(orders).toHaveLength(1);
        expect(orders[0]!.status).toBe('FAILED');
    });

    it('se o gateway está fora na consulta, devolve o status salvo em vez de falhar', async () => {
        const { token, userId } = await registerCustomer();
        const payment = await createPayment(token, (await createProduct()).id);

        const flakyGateway = new MockGateway();
        vi.spyOn(flakyGateway, 'getPayment').mockRejectedValue(new GatewayError(504, 'GATEWAY_TIMEOUT', 'timeout'));
        vi.spyOn(console, 'warn').mockImplementation(() => {});

        const result = await new PaymentService(flakyGateway).getPayment(userId, payment.id);
        expect(result.status).toBe('PENDING');
    });
});

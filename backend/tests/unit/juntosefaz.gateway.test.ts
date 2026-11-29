import { describe, expect, it, vi } from 'vitest';
import { JuntosSeFazGateway } from '../../src/gateways/juntosefaz.gateway';
import { GatewayError } from '../../src/lib/error';

const BASE_URL = 'https://gateway.test/api/v1';

/** fetch falso que devolve uma resposta JSON fixa e guarda as chamadas. */
function fakeFetch(status: number, body: unknown) {
    return vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
    );
}

const gatewayWith = (fetchFn: ReturnType<typeof vi.fn>) =>
    new JuntosSeFazGateway(BASE_URL, 'token-secreto', fetchFn as unknown as typeof fetch);

describe('JuntosSeFazGateway', () => {
    it('cria a cobrança em reais, com Bearer token, e normaliza a resposta', async () => {
        const fetchFn = fakeFetch(201, {
            id: 'payments_0123456789abcdef',
            status: 'pending',
            amount: 49.9,
            pix_code: 'SIMULATED_PIX_NOT_PAYABLE_123',
            environment: 'staging',
            simulated: true,
        });

        const result = await gatewayWith(fetchFn).createPayment({ amountCents: 4990, reference: 'pedido-1', method: 'pix' });

        const [url, init] = fetchFn.mock.calls[0]!;
        expect(url).toBe(`${BASE_URL}/payments`);
        expect(init?.method).toBe('POST');
        expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer token-secreto');
        expect(JSON.parse(init?.body as string)).toEqual({ amount: 49.9, currency: 'BRL', reference: 'pedido-1', method: 'pix' });

        expect(result).toMatchObject({
            gatewayId: 'payments_0123456789abcdef',
            status: 'PENDING',
            pixCode: 'SIMULATED_PIX_NOT_PAYABLE_123',
        });
        expect(result.raw).toMatchObject({ environment: 'staging' });
    });

    it('usa as ações do sandbox para simular e cancelar', async () => {
        const approve = fakeFetch(200, { id: 'payments_1', status: 'approved' });
        await expect(gatewayWith(approve).simulate('payments_1', 'approved')).resolves.toMatchObject({ status: 'APPROVED' });
        expect(approve.mock.calls[0]![0]).toBe(`${BASE_URL}/payments/payments_1/approve`);

        const decline = fakeFetch(200, { id: 'payments_1', status: 'declined' });
        await gatewayWith(decline).simulate('payments_1', 'declined');
        expect(decline.mock.calls[0]![0]).toBe(`${BASE_URL}/payments/payments_1/decline`);

        // O gateway escreve "cancelled" (dois L): o adaptador normaliza.
        const cancel = fakeFetch(200, { id: 'payments_1', status: 'cancelled' });
        await expect(gatewayWith(cancel).cancelPayment('payments_1')).resolves.toMatchObject({ status: 'CANCELLED' });
        expect(cancel.mock.calls[0]![0]).toBe(`${BASE_URL}/payments/payments_1/cancel`);
    });

    it('protege o id na URL contra path traversal', async () => {
        const fetchFn = fakeFetch(200, { id: 'x', status: 'pending' });
        await gatewayWith(fetchFn).getPayment('../balance');
        expect(fetchFn.mock.calls[0]![0]).toBe(`${BASE_URL}/payments/..%2Fbalance`);
    });

    it.each([
        [401, { error: 'invalid_token' }, 502, 'GATEWAY_INVALID_CREDENTIALS'],
        [422, { error: 'invalid_amount' }, 422, 'GATEWAY_INVALID_VALUE'],
        [429, {}, 429, 'GATEWAY_RATE_LIMITED'],
        [503, { error: 'sandbox_unavailable' }, 503, 'GATEWAY_UNAVAILABLE'],
        [500, {}, 502, 'GATEWAY_ERROR'],
    ])('traduz HTTP %i do gateway para %s', async (gatewayStatus, body, ourStatus, code) => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const error = await gatewayWith(fakeFetch(gatewayStatus, body))
            .createPayment({ amountCents: 100, reference: 'r', method: 'pix' })
            .catch((e: unknown) => e);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error).toMatchObject({ statusCode: ourStatus, code, gatewayStatus });
    });

    it('não vaza o token na mensagem de erro', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const error = (await gatewayWith(fakeFetch(401, { error: 'invalid_token' }))
            .getPayment('x')
            .catch((e: unknown) => e)) as GatewayError;
        expect(JSON.stringify({ message: error.message, details: error.details })).not.toContain('token-secreto');
    });

    it('trata falha de rede e timeout', async () => {
        const network = vi.fn(async () => {
            throw new TypeError('fetch failed');
        });
        await expect(gatewayWith(network).getPayment('x')).rejects.toMatchObject({ code: 'GATEWAY_UNREACHABLE', statusCode: 503 });

        const timeout = vi.fn(async () => {
            throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
        });
        await expect(gatewayWith(timeout).getPayment('x')).rejects.toMatchObject({ code: 'GATEWAY_TIMEOUT', statusCode: 504 });
    });

    it('recusa resposta sem id/status ou com status desconhecido', async () => {
        await expect(
            gatewayWith(fakeFetch(201, { ok: true })).createPayment({ amountCents: 100, reference: 'r', method: 'pix' }),
        ).rejects.toMatchObject({ code: 'GATEWAY_BAD_RESPONSE' });

        await expect(gatewayWith(fakeFetch(200, { id: 'x', status: 'updated' })).getPayment('x')).rejects.toMatchObject({
            code: 'GATEWAY_UNKNOWN_STATUS',
        });
    });
});

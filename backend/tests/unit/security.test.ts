import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../../src/lib/password';
import { signToken, verifyToken } from '../../src/lib/jwt';
import { signWebhookBody, WebhookService } from '../../src/services/webhook.service';
import { randomPassword, randomSecret } from '../fixtures';

describe('senha (scrypt)', () => {
    it('gera hash com salt aleatório e valida a senha certa', () => {
        const password = randomPassword();
        const a = hashPassword(password);
        const b = hashPassword(password);
        expect(a).not.toBe(b); // salts diferentes
        expect(a).not.toContain(password);
        expect(verifyPassword(password, a)).toBe(true);
    });

    it('rejeita senha errada e hash malformado', () => {
        const password = randomPassword();
        const hash = hashPassword(password);
        expect(verifyPassword(randomPassword(), hash)).toBe(false);
        expect(verifyPassword(password, 'lixo')).toBe(false);
        expect(verifyPassword(password, 'aa:bb')).toBe(false);
    });
});

describe('JWT', () => {
    it('assina e valida o token com id e papel', () => {
        const token = signToken({ sub: 'user-1', role: 'CUSTOMER' });
        expect(verifyToken(token)).toEqual({ sub: 'user-1', role: 'CUSTOMER' });
    });

    it('rejeita token assinado com outra chave', () => {
        const forged = jwt.sign({ sub: 'user-1', role: 'ADMIN' }, randomSecret(32));
        expect(verifyToken(forged)).toBeNull();
    });

    it('rejeita token expirado', () => {
        const expired = jwt.sign(
            { sub: 'user-1', role: 'CUSTOMER', exp: Math.floor(Date.now() / 1000) - 60 },
            process.env.JWT_SECRET!,
        );
        expect(verifyToken(expired)).toBeNull();
    });

    it('rejeita token com "alg: none"', () => {
        const unsigned = jwt.sign({ sub: 'user-1', role: 'ADMIN' }, '', { algorithm: 'none' });
        expect(verifyToken(unsigned)).toBeNull();
    });

    it('rejeita papel desconhecido', () => {
        const token = jwt.sign({ sub: 'user-1', role: 'ROOT' }, process.env.JWT_SECRET!);
        expect(verifyToken(token)).toBeNull();
    });
});

describe('assinatura do webhook (HMAC-SHA256)', () => {
    const service = new WebhookService();
    const body = Buffer.from('{"gatewayId":"mock_1","status":"approved"}');

    it('aceita a assinatura correta (inclusive em maiúsculas)', () => {
        const signature = signWebhookBody(body);
        expect(service.verifySignature(body, signature)).toBe(true);
        expect(service.verifySignature(body, signature.toUpperCase())).toBe(true);
    });

    it('rejeita assinatura ausente, errada ou de tamanho diferente', () => {
        expect(service.verifySignature(body, undefined)).toBe(false);
        expect(service.verifySignature(body, 'abc')).toBe(false);
        expect(service.verifySignature(body, signWebhookBody(body, randomSecret(32)))).toBe(false);
    });

    it('rejeita quando o corpo foi alterado (mesmo só a formatação)', () => {
        const signature = signWebhookBody(body);
        const reformatted = Buffer.from('{ "gatewayId": "mock_1", "status": "approved" }');
        expect(service.verifySignature(reformatted, signature)).toBe(false);
    });
});

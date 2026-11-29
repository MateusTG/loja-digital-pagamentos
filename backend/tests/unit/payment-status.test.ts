import { describe, expect, it } from 'vitest';
import {
    canTransition,
    isExpired,
    isFinal,
    mapGatewayStatus,
    orderStatusFor,
    paymentStatusFromGateway,
} from '../../src/services/payment-status';

describe('payment-status', () => {
    describe('mapeamento do gateway', () => {
        it('normaliza o "cancelled" (dois L) do gateway para CANCELED', () => {
            expect(paymentStatusFromGateway('CANCELLED')).toBe('CANCELED');
            expect(mapGatewayStatus('cancelled')).toBe('CANCELED');
        });

        it('aceita status em minúsculas (formato do webhook)', () => {
            expect(mapGatewayStatus('approved')).toBe('APPROVED');
            expect(mapGatewayStatus('declined')).toBe('DECLINED');
        });

        it('rejeita status desconhecido em vez de assumir pending', () => {
            expect(() => mapGatewayStatus('paid_maybe')).toThrow(/desconhecido/);
        });
    });

    describe('máquina de estados', () => {
        it('permite sair de PENDING para os desfechos', () => {
            for (const to of ['APPROVED', 'DECLINED', 'FAILED', 'EXPIRED', 'CANCELED'] as const) {
                expect(canTransition('PENDING', to)).toBe(true);
            }
        });

        it('não deixa um pagamento aprovado voltar para pendente', () => {
            expect(canTransition('APPROVED', 'PENDING')).toBe(false);
            expect(canTransition('APPROVED', 'DECLINED')).toBe(false);
        });

        it('aprovado só pode ser estornado', () => {
            expect(canTransition('APPROVED', 'REFUNDED')).toBe(true);
        });

        it('estados finais não mudam', () => {
            for (const status of ['DECLINED', 'FAILED', 'EXPIRED', 'CANCELED', 'REFUNDED'] as const) {
                expect(isFinal(status)).toBe(true);
                expect(canTransition(status, 'APPROVED')).toBe(false);
            }
            expect(isFinal('PENDING')).toBe(false);
        });
    });

    it('deriva o status do pedido a partir do pagamento', () => {
        expect(orderStatusFor('APPROVED')).toBe('PAID');
        expect(orderStatusFor('DECLINED')).toBe('FAILED');
        expect(orderStatusFor('EXPIRED')).toBe('FAILED');
        expect(orderStatusFor('CANCELED')).toBe('CANCELED');
        expect(orderStatusFor('PENDING')).toBe('PENDING');
    });

    it('expira o Pix depois do prazo', () => {
        const createdAt = new Date('2026-01-01T12:00:00Z');
        expect(isExpired(createdAt, 30, new Date('2026-01-01T12:29:59Z'))).toBe(false);
        expect(isExpired(createdAt, 30, new Date('2026-01-01T12:30:01Z'))).toBe(true);
    });
});

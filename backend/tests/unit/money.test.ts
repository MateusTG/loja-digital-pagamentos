import { describe, expect, it } from 'vitest';
import { centsToReais, reaisToCents } from '../../src/lib/money';

describe('money', () => {
    it('converte centavos para reais', () => {
        expect(centsToReais(4990)).toBe(49.9);
        expect(centsToReais(1)).toBe(0.01);
        expect(centsToReais(0)).toBe(0);
    });

    it('converte reais para centavos arredondando o erro de ponto flutuante', () => {
        // 0.1 * 3 = 0.30000000000000004 em JavaScript
        expect(reaisToCents(0.1 * 3)).toBe(30);
        expect(reaisToCents(19.99)).toBe(1999);
        expect(reaisToCents(1.005)).toBe(100); // 1.005 é representado como 1.00499999...
    });

    it('é reversível para valores em centavos', () => {
        for (const cents of [1, 99, 4990, 19990, 123456]) {
            expect(reaisToCents(centsToReais(cents))).toBe(cents);
        }
    });
});

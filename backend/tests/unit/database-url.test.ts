import { describe, expect, it } from 'vitest';
import { resolveDatabaseUrl } from '../../src/config/database-url';
import { randomSecret } from '../fixtures';

describe('resolveDatabaseUrl', () => {
    it('monta a URL a partir das partes POSTGRES_*', () => {
        const password = randomSecret();
        const url = resolveDatabaseUrl({
            POSTGRES_USER: 'app',
            POSTGRES_PASSWORD: password,
            POSTGRES_DB: 'loja',
            POSTGRES_HOST: 'db',
            POSTGRES_PORT: '5432',
        });
        expect(url).toBe(`postgresql://app:${password}@db:5432/loja`);
    });

    it('escapa caracteres especiais da senha', () => {
        const url = resolveDatabaseUrl({ POSTGRES_USER: 'app', POSTGRES_PASSWORD: 'a@b:c/d', POSTGRES_DB: 'loja' })!;
        expect(new URL(url).password).toBe(encodeURIComponent('a@b:c/d'));
        expect(new URL(url).hostname).toBe('localhost');
    });

    it('dá prioridade à DATABASE_URL e permite trocar o nome do banco', () => {
        const base = `postgresql://app:${randomSecret()}@host:5432/loja`;
        expect(resolveDatabaseUrl({ DATABASE_URL: base, POSTGRES_USER: 'outro' })).toBe(base);
        expect(new URL(resolveDatabaseUrl({ DATABASE_URL: base }, 'loja_test')!).pathname).toBe('/loja_test');
    });

    it('devolve undefined se faltar alguma parte', () => {
        expect(resolveDatabaseUrl({ POSTGRES_USER: 'app', POSTGRES_DB: 'loja' })).toBeUndefined();
        expect(resolveDatabaseUrl({})).toBeUndefined();
    });
});

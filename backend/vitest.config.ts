import { config as loadEnv } from 'dotenv';
import { defineConfig } from 'vitest/config';

loadEnv({ quiet: true });

/**
 * Os testes de integração usam um banco SEPARADO (loja_test) para nunca sujar o de desenvolvimento.
 * Prioridade: TEST_DATABASE_URL > DATABASE_URL com o nome do banco trocado para "loja_test".
 */
function testDatabaseUrl(): string {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;
  const base = process.env.DATABASE_URL ?? 'postgresql://user:password@localhost:5435/loja';
  const url = new URL(base);
  url.pathname = '/loja_test';
  return url.toString();
}

const testEnv = {
  NODE_ENV: 'test',
  DATABASE_URL: testDatabaseUrl(),
  GATEWAY_MODE: 'mock',
  JWT_SECRET: 'test-jwt-secret-com-pelo-menos-32-caracteres!!',
  JWT_EXPIRES_IN: '1h',
  WEBHOOK_SECRET: 'test-webhook-secret-com-pelo-menos-32-caracteres',
  CORS_ORIGIN: 'http://localhost:5173',
};

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: ['tests/unit/**/*.test.ts'],
          env: testEnv,
        },
      },
      {
        test: {
          name: 'integration',
          include: ['tests/integration/**/*.test.ts'],
          env: testEnv,
          // Os arquivos compartilham o mesmo banco: rodar em sequência evita corridas.
          fileParallelism: false,
          testTimeout: 15_000,
        },
      },
    ],
  },
});

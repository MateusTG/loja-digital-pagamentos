import { randomBytes } from 'node:crypto';
import { config as loadEnv } from 'dotenv';
import { defineConfig } from 'vitest/config';
import { resolveDatabaseUrl } from './src/config/database-url';

loadEnv({ quiet: true });

/**
 * Os testes de integração usam um banco SEPARADO (loja_test) para nunca sujar o de desenvolvimento.
 * Prioridade: TEST_DATABASE_URL > mesma conexão do .env com o banco trocado para "loja_test".
 */
function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL ?? resolveDatabaseUrl(process.env, 'loja_test');
  if (!url) throw new Error('Configure o banco no backend/.env (DATABASE_URL ou POSTGRES_*) para rodar os testes.');
  return url;
}

const testEnv = {
  NODE_ENV: 'test',
  DATABASE_URL: testDatabaseUrl(),
  GATEWAY_MODE: 'mock',
  // Segredos gerados a cada execução: nada sensível fica escrito no código.
  JWT_SECRET: randomBytes(32).toString('hex'),
  JWT_EXPIRES_IN: '1h',
  WEBHOOK_SECRET: randomBytes(32).toString('hex'),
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

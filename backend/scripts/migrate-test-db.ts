/**
 * Prepara o banco dos testes de integração: cria "loja_test" (se não existir) e aplica as migrações.
 * Uso: npm run db:migrate:test
 */
import { execFileSync } from 'node:child_process';
import { config as loadEnv } from 'dotenv';
import pg from 'pg';
import { resolveDatabaseUrl } from '../src/config/database-url';

loadEnv({ quiet: true });

const base = process.env.TEST_DATABASE_URL ?? resolveDatabaseUrl(process.env, 'loja_test');
if (!base) {
    console.error('Configure o banco no .env (DATABASE_URL ou POSTGRES_USER/POSTGRES_PASSWORD/POSTGRES_DB).');
    process.exit(1);
}

const testUrl = new URL(base);
const dbName = decodeURIComponent(testUrl.pathname.slice(1));

if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    console.error(`Nome de banco inválido: ${dbName}`);
    process.exit(1);
}

// Conecta no banco "postgres" (sempre existe) só para criar o de testes.
const adminUrl = new URL(testUrl);
adminUrl.pathname = '/postgres';
const client = new pg.Client({ connectionString: adminUrl.toString() });
await client.connect();
const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
if (exists.rowCount === 0) {
    await client.query(`CREATE DATABASE "${dbName}"`);
    console.log(`Banco ${dbName} criado.`);
} else {
    console.log(`Banco ${dbName} já existe.`);
}
await client.end();

execFileSync('npx', ['prisma', 'db', 'migrate', '--db', testUrl.toString()], { stdio: 'inherit' });
console.log('Banco de testes pronto.');

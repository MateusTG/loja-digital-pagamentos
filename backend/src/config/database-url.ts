/**
 * Monta a URL de conexão do PostgreSQL.
 *
 * Prioridade:
 *  1. DATABASE_URL, se definida (ex.: banco gerenciado em produção);
 *  2. as partes POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB, POSTGRES_HOST e POSTGRES_PORT.
 *
 * Montar a partir das partes evita escrever "usuario:senha@host" em arquivos de configuração
 * (docker-compose.yml, .env.example), o que scanners de segredos como o GitGuardian acusam.
 * Usado pela API (env.ts), pelo Prisma CLI (prisma.config.ts) e pelos testes.
 */
export type DatabaseEnv = Record<string, string | undefined>;

export function resolveDatabaseUrl(env: DatabaseEnv = process.env, databaseName?: string): string | undefined {
  if (env.DATABASE_URL) {
    if (!databaseName) return env.DATABASE_URL;
    const url = new URL(env.DATABASE_URL);
    url.pathname = `/${databaseName}`;
    return url.toString();
  }

  const { POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB } = env;
  if (!POSTGRES_USER || !POSTGRES_PASSWORD || !POSTGRES_DB) return undefined;

  const host = env.POSTGRES_HOST ?? 'localhost';
  const port = env.POSTGRES_PORT ?? '5432';
  const user = encodeURIComponent(POSTGRES_USER);
  const password = encodeURIComponent(POSTGRES_PASSWORD);
  const name = encodeURIComponent(databaseName ?? POSTGRES_DB);
  return `postgresql://${user}:${password}@${host}:${port}/${name}`;
}

/**
 * Erros do driver chegam como SqlQueryError com o SQLSTATE do Postgres (às vezes dentro de `cause`).
 * 23505 = violação de unicidade (ex.: e-mail já cadastrado, em uma corrida entre duas requisições).
 */
type WithSqlState = { sqlState?: string; code?: string; cause?: unknown };

export function isUniqueViolation(error: unknown): boolean {
    let current: unknown = error;
    for (let depth = 0; current && depth < 5; depth++) {
        const candidate = current as WithSqlState;
        if (candidate.sqlState === '23505' || candidate.code === '23505') return true;
        current = candidate.cause;
    }
    return false;
}

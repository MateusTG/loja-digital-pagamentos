import { randomBytes } from 'node:crypto';

/**
 * Valores sensíveis dos testes são gerados a cada execução: nenhuma senha ou chave
 * fica escrita no código (evita alertas de scanners como o GitGuardian e o mau hábito).
 */
export const randomSecret = (bytes = 24) => randomBytes(bytes).toString('base64url');

/** Senha válida (>= 8 caracteres) e diferente a cada chamada. */
export const randomPassword = () => `Pw-${randomSecret(12)}`;

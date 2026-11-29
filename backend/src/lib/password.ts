import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const KEY_LENGTH = 64;

/** Gera o hash no formato "salt:hash" com scrypt (nativo do Node, resistente a força bruta). */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, KEY_LENGTH).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;

  const storedHash = Buffer.from(hash, 'hex');
  const candidate = scryptSync(password, salt, KEY_LENGTH);
  // timingSafeEqual lança se os tamanhos forem diferentes; e compara em tempo constante.
  return storedHash.length === candidate.length && timingSafeEqual(storedHash, candidate);
}

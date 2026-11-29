import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

export type Role = 'CUSTOMER' | 'ADMIN';

export type TokenPayload = {
  sub: string;  // id do usuário
  role: Role;
};

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN as NonNullable<SignOptions['expiresIn']>, // formato validado no env.ts
  });
}

/** Devolve o payload, ou null se o token for inválido, expirado ou de formato inesperado. */
export function verifyToken(token: string): TokenPayload | null {
  try {
    // Fixar o algoritmo impede o ataque de trocar o "alg" do cabeçalho.
    const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof decoded === 'string' || typeof decoded.sub !== 'string') return null;
    const role = decoded['role'];
    if (role !== 'CUSTOMER' && role !== 'ADMIN') return null;
    return { sub: decoded.sub, role };
  } catch {
    return null;
  }
}

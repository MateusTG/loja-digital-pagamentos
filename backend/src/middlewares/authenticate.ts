import type { Request, Response, NextFunction } from 'express';
import { ForbiddenError, UnauthorizedError } from '../lib/error';
import { verifyToken } from '../lib/jwt';

/** Exige "Authorization: Bearer <jwt>" e preenche req.user. */
export const authenticate = (req: Request, _res: Response, next: NextFunction) => {
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    const payload = scheme === 'Bearer' && token ? verifyToken(token) : null;
    if (!payload) {
        throw new UnauthorizedError('Token ausente ou inválido');
    }
    req.user = { id: payload.sub, role: payload.role };
    next();
};

/** Usar depois do authenticate. */
export const requireAdmin = (req: Request, _res: Response, next: NextFunction) => {
    if (req.user?.role !== 'ADMIN') {
        throw new ForbiddenError('Apenas administradores');
    }
    next();
};

/** Para controllers de rotas protegidas: devolve o usuário autenticado (ou 401). */
export const currentUser = (req: Pick<Request, 'user'>) => {
    if (!req.user) throw new UnauthorizedError('Token ausente ou inválido');
    return req.user;
};

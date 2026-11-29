import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError, GatewayError } from '../lib/error';

/** Erros que o body-parser do Express lança (JSON malformado, corpo grande demais). */
type BodyParserError = Error & { type?: string; status?: number };

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
    if (err instanceof ZodError) {
        res.status(400).json({
            error: 'VALIDATION_ERROR',
            message: 'Dados inválidos',
            issues: err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
        });
        return;
    }

    if (err instanceof AppError) {
        if (err instanceof GatewayError) {
            // Detalhes do gateway ficam só no log (nunca contêm o header Authorization).
            console.error(`[gateway] ${err.code} (status do gateway: ${err.gatewayStatus ?? '-'})`, err.details ?? '');
        }
        res.status(err.statusCode).json({ error: err.code, message: err.message });
        return;
    }

    const bodyError = err as BodyParserError;
    if (bodyError?.type === 'entity.parse.failed') {
        res.status(400).json({ error: 'INVALID_JSON', message: 'O corpo da requisição não é um JSON válido' });
        return;
    }
    if (bodyError?.type === 'entity.too.large') {
        res.status(413).json({ error: 'PAYLOAD_TOO_LARGE', message: 'Corpo da requisição muito grande' });
        return;
    }

    // Erro inesperado: detalhe completo só no log; o cliente recebe uma mensagem genérica.
    console.error(err);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Erro interno' });
}

export function notFoundHandler(_req: Request, res: Response) {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Rota não encontrada' });
}

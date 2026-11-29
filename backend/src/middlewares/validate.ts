import type { Request, Response, NextFunction } from 'express';
import type { z } from 'zod';

/**
 * Valida (e normaliza) req.body ou req.params com um schema do Zod.
 * Se falhar, o ZodError segue para o error-handler, que responde 400 com os campos inválidos.
 * Obs.: no Express 5 req.query é somente leitura, por isso não é suportado aqui.
 */
export const validate =
    (schema: z.ZodType, where: 'body' | 'params' = 'body') =>
    (req: Request, _res: Response, next: NextFunction) => {
        req[where] = schema.parse(req[where]) as never;
        next();
    };

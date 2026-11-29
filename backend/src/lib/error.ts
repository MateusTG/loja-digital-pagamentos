/**
 * Erro "esperado" da aplicação. O error-handler responde com statusCode e { error: code, message }.
 * `code` é estável (o front pode usar para decidir o que mostrar); `message` é para humanos.
 */
export class AppError extends Error {
    constructor(
        public readonly statusCode: number,
        public readonly code: string,
        message: string,
    ) {
        super(message);
        this.name = 'AppError';
    }
}

export class NotFoundError extends AppError {
    constructor(resource: string) {
        super(404, 'NOT_FOUND', `${resource} não encontrado`);
    }
}

export class UnauthorizedError extends AppError {
    constructor(message = 'Não autorizado') {
        super(401, 'UNAUTHORIZED', message);
    }
}

export class ForbiddenError extends AppError {
    constructor(message = 'Acesso negado') {
        super(403, 'FORBIDDEN', message);
    }
}

export class ConflictError extends AppError {
    constructor(code: string, message: string) {
        super(409, code, message);
    }
}

/**
 * Falha ao falar com o gateway de pagamento.
 * statusCode é o que a NOSSA API responde; gatewayStatus é o que o gateway respondeu (se respondeu).
 */
export class GatewayError extends AppError {
    constructor(
        statusCode: number,
        code: string,
        message: string,
        public readonly gatewayStatus?: number,
        public readonly details?: unknown,
    ) {
        super(statusCode, code, message);
        this.name = 'GatewayError';
    }
}

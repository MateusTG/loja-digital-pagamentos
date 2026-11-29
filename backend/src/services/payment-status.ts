import type { GatewayStatus } from '../gateways/payment.gateway';

// Espelham os enums do schema.prisma.
export type PaymentStatus = 'PENDING' | 'APPROVED' | 'FAILED' | 'EXPIRED' | 'CANCELED' | 'REFUNDED' | 'DECLINED';
export type OrderStatus = 'PENDING' | 'PAID' | 'FAILED' | 'CANCELED';
export type PaymentEventSource = 'WEBHOOK' | 'POLLING' | 'SIMULATION' | 'SYSTEM';

/** Status do gateway -> status do Payment no banco (o gateway escreve "CANCELLED", com dois L). */
const fromGateway: Record<GatewayStatus, PaymentStatus> = {
    PENDING: 'PENDING',
    APPROVED: 'APPROVED',
    DECLINED: 'DECLINED',
    FAILED: 'FAILED',
    CANCELLED: 'CANCELED',
    REFUNDED: 'REFUNDED',
    EXPIRED: 'EXPIRED',
};

/** Máquina de estados: para onde cada status pode ir. Estados finais não saem do lugar. */
const transitions: Record<PaymentStatus, readonly PaymentStatus[]> = {
    PENDING: ['APPROVED', 'DECLINED', 'FAILED', 'EXPIRED', 'CANCELED'],
    APPROVED: ['REFUNDED'],
    DECLINED: [],
    FAILED: [],
    EXPIRED: [],
    CANCELED: [],
    REFUNDED: [],
};

/** Status do pagamento -> status do pedido. */
const toOrder: Record<PaymentStatus, OrderStatus> = {
    PENDING: 'PENDING',
    APPROVED: 'PAID',
    DECLINED: 'FAILED',
    FAILED: 'FAILED',
    EXPIRED: 'FAILED',
    CANCELED: 'CANCELED',
    REFUNDED: 'CANCELED',
};

export const paymentStatusFromGateway = (status: GatewayStatus): PaymentStatus => fromGateway[status];

/** Para status que chegam como texto (ex.: o webhook manda "approved", em minúsculas). */
export const mapGatewayStatus = (status: string): PaymentStatus => {
    const mapped = fromGateway[status.toUpperCase() as GatewayStatus];
    if (!mapped) throw new Error(`Status desconhecido do gateway: ${status}`);
    return mapped;
};

export const canTransition = (from: PaymentStatus, to: PaymentStatus): boolean => transitions[from].includes(to);

export const isFinal = (status: PaymentStatus): boolean => transitions[status].length === 0;

export const orderStatusFor = (status: PaymentStatus): OrderStatus => toOrder[status];

/** Pix pendente além do prazo deve expirar. */
export const isExpired = (createdAt: Date, expirationMinutes: number, now = new Date()): boolean =>
    now.getTime() - createdAt.getTime() > expirationMinutes * 60_000;

export const expiresAt = (createdAt: Date, expirationMinutes: number): Date =>
    new Date(createdAt.getTime() + expirationMinutes * 60_000);

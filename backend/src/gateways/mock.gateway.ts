import { randomUUID } from 'node:crypto';
import type {
    CreatePaymentInput,
    GatewayPayment,
    PaymentGateway,
    SimulatedOutcome,
} from './payment.gateway';

/**
 * Gateway falso, usado quando não há token do Juntos Se Faz (GATEWAY_MODE=mock).
 * Devolve respostas no MESMO formato do sandbox real: a cobrança nasce "pending",
 * a consulta continua "pending" e o desfecho vem pela simulação (ou pelo webhook).
 */
export class MockGateway implements PaymentGateway {
    readonly name = 'mock';

    async createPayment({ amountCents, reference, method }: CreatePaymentInput): Promise<GatewayPayment> {
        const gatewayId = `mock_${randomUUID()}`;
        const pixCode = `00020126MOCKPIX${gatewayId.replace(/-/g, '').slice(0, 24).toUpperCase()}5204000053039865802BR`;
        const raw = {
            id: gatewayId,
            status: 'pending',
            amount: amountCents / 100,
            currency: 'BRL',
            reference,
            method,
            pix_code: pixCode,
            environment: 'mock',
            simulated: true,
            created_at: new Date().toISOString(),
        };
        return { gatewayId, status: 'PENDING', pixCode, raw };
    }

    async getPayment(gatewayId: string): Promise<GatewayPayment> {
        return this.response(gatewayId, 'pending');
    }

    async cancelPayment(gatewayId: string): Promise<GatewayPayment> {
        return this.response(gatewayId, 'cancelled');
    }

    async simulate(gatewayId: string, outcome: SimulatedOutcome): Promise<GatewayPayment> {
        return this.response(gatewayId, outcome);
    }

    private response(gatewayId: string, status: 'pending' | 'approved' | 'declined' | 'cancelled'): GatewayPayment {
        return {
            gatewayId,
            status: status.toUpperCase() as GatewayPayment['status'],
            pixCode: null,
            raw: { id: gatewayId, status, environment: 'mock', simulated: true },
        };
    }
}

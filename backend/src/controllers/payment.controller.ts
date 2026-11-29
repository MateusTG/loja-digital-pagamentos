import type { Request, Response } from 'express';
import { PaymentService } from '../services/payment.service';
import { currentUser } from '../middlewares/authenticate';
import type { CreatePaymentBody, SimulatePaymentBody } from '../schemas/payment.schema';

const paymentService = new PaymentService();

type PaymentParams = { paymentId: string };

// Erros (inclusive os assíncronos) seguem para o error-handler: o Express 5 repassa promessas rejeitadas.
export class PaymentController {
    static async create(req: Request<object, unknown, CreatePaymentBody>, res: Response) {
        const payment = await paymentService.createPayment(currentUser(req).id, req.body);
        res.status(201).json(payment);
    }

    static async list(req: Request, res: Response) {
        res.json(await paymentService.listPayments(currentUser(req).id));
    }

    static async show(req: Request<PaymentParams>, res: Response) {
        res.json(await paymentService.getPayment(currentUser(req).id, req.params.paymentId));
    }

    static async cancel(req: Request<PaymentParams>, res: Response) {
        res.json(await paymentService.cancelPayment(currentUser(req).id, req.params.paymentId));
    }

    static async simulate(req: Request<PaymentParams, unknown, SimulatePaymentBody>, res: Response) {
        const payment = await paymentService.simulatePayment(currentUser(req).id, req.params.paymentId, req.body.outcome);
        res.json(payment);
    }
}

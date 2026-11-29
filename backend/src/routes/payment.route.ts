import { Router } from 'express';
import { PaymentController } from '../controllers/payment.controller';
import { authenticate } from '../middlewares/authenticate';
import { paymentLimiter } from '../middlewares/rate-limit';
import { validate } from '../middlewares/validate';
import { createPaymentSchema, paymentIdParamSchema, simulatePaymentSchema } from '../schemas/payment.schema';

export const paymentRoutes = Router();

paymentRoutes.use(authenticate); // todas as rotas de pagamento exigem login

paymentRoutes.post('/', paymentLimiter, validate(createPaymentSchema), PaymentController.create);
paymentRoutes.get('/', PaymentController.list);
paymentRoutes.get('/:paymentId', validate(paymentIdParamSchema, 'params'), PaymentController.show);
paymentRoutes.post('/:paymentId/cancel', paymentLimiter, validate(paymentIdParamSchema, 'params'), PaymentController.cancel);
// Ambiente de testes (sandbox/mock): simula o cliente pagando (ou o banco recusando) o Pix.
paymentRoutes.post(
    '/:paymentId/simulate',
    paymentLimiter,
    validate(paymentIdParamSchema, 'params'),
    validate(simulatePaymentSchema),
    PaymentController.simulate,
);

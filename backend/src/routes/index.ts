import { Router } from 'express';
import { authRoutes } from './auth.route';
import { adminProductRoutes, productRoutes } from './product.route';
import { paymentRoutes } from './payment.route';

/** Rotas JSON da API (montadas em /api, depois do express.json()). */
export const apiRoutes = Router();

apiRoutes.use('/auth', authRoutes);
apiRoutes.use('/products', productRoutes);
apiRoutes.use('/admin/products', adminProductRoutes);
apiRoutes.use('/payments', paymentRoutes);

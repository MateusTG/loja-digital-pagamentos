import { Router } from 'express';
import { ProductController } from '../controllers/product.controller';
import { authenticate, requireAdmin } from '../middlewares/authenticate';
import { validate } from '../middlewares/validate';
import { createProductSchema, productIdParamSchema, updateProductSchema } from '../schemas/product.schema';

export const productRoutes = Router();

// Público (vitrine)
productRoutes.get('/', ProductController.listActive);
productRoutes.get('/:id', validate(productIdParamSchema, 'params'), ProductController.getActive);

// Administração: alterar preço/produto exige papel ADMIN.
export const adminProductRoutes = Router();

adminProductRoutes.use(authenticate, requireAdmin);
adminProductRoutes.get('/', ProductController.listAll);
adminProductRoutes.post('/', validate(createProductSchema), ProductController.create);
adminProductRoutes.patch('/:id', validate(productIdParamSchema, 'params'), validate(updateProductSchema), ProductController.update);
adminProductRoutes.delete('/:id', validate(productIdParamSchema, 'params'), ProductController.deactivate);

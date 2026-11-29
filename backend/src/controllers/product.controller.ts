import type { Request, Response } from 'express';
import { ProductService } from '../services/product.service';
import type { CreateProductInput, UpdateProductInput } from '../schemas/product.schema';

const productService = new ProductService();

type IdParams = { id: string };

export class ProductController {
    // ---- Público ----

    static async listActive(_req: Request, res: Response) {
        res.json(await productService.listActive());
    }

    static async getActive(req: Request<IdParams>, res: Response) {
        res.json(await productService.getActive(req.params.id));
    }

    // ---- Admin ----

    static async listAll(_req: Request, res: Response) {
        res.json(await productService.listAll());
    }

    static async create(req: Request<object, unknown, CreateProductInput>, res: Response) {
        res.status(201).json(await productService.create(req.body));
    }

    static async update(req: Request<IdParams, unknown, UpdateProductInput>, res: Response) {
        res.json(await productService.update(req.params.id, req.body));
    }

    static async deactivate(req: Request<IdParams>, res: Response) {
        await productService.deactivate(req.params.id);
        res.status(204).send();
    }
}

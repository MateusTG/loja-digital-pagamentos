import { db } from '../prisma/db';
import { NotFoundError } from '../lib/error';
import type { CreateProductInput, UpdateProductInput } from '../schemas/product.schema';

export class ProductService {
    private readonly products = db.orm.public.Product;

    /** Vitrine pública: só produtos ativos. */
    async listActive() {
        return this.products.where({ active: true }).orderBy((p) => p.priceCents.asc()).all();
    }

    /** Produto ativo (usado pela vitrine e pelo checkout). Inativo responde 404. */
    async getActive(id: string) {
        const product = await this.products.where({ id }).first();
        if (!product || !product.active) throw new NotFoundError('Produto');
        return product;
    }

    // ---- Administração ----

    async listAll() {
        return this.products.orderBy((p) => p.name.asc()).all();
    }

    async create(data: CreateProductInput) {
        return this.products.create(data);
    }

    async update(id: string, data: UpdateProductInput) {
        const updated = await this.products.where({ id }).update(stripUndefined(data));
        if (!updated) throw new NotFoundError('Produto');
        return updated;
    }

    /**
     * "Exclusão" lógica: o produto sai da vitrine, mas continua no banco, porque pedidos
     * antigos apontam para ele (chave estrangeira) e o histórico do cliente não pode quebrar.
     */
    async deactivate(id: string) {
        const updated = await this.products.where({ id }).update({ active: false });
        if (!updated) throw new NotFoundError('Produto');
        return updated;
    }
}

/** Com exactOptionalPropertyTypes, campos `undefined` não podem ir para o update. */
function stripUndefined<T extends Record<string, unknown>>(data: T) {
    return Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined)) as {
        [K in keyof T]?: Exclude<T[K], undefined>;
    };
}

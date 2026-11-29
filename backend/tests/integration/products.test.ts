import { afterAll, describe, expect, it } from 'vitest';
import { db } from '../../src/prisma/db';
import { api, auth, createAdmin, createProduct, registerCustomer } from './helpers';

afterAll(() => db.close());

describe('Produtos', () => {
    it('a vitrine mostra só produtos ativos', async () => {
        const active = await createProduct();
        const inactive = await createProduct({ active: false });

        const res = await api().get('/api/products').expect(200);
        const ids = res.body.map((p: { id: string }) => p.id);
        expect(ids).toContain(active.id);
        expect(ids).not.toContain(inactive.id);

        await api().get(`/api/products/${active.id}`).expect(200);
        await api().get(`/api/products/${inactive.id}`).expect(404);
        await api().get('/api/products/nao-e-uuid').expect(400);
    });

    it('cliente comum não acessa a administração (403)', async () => {
        const { token } = await registerCustomer();
        await api().get('/api/admin/products').set(auth(token)).expect(403);
        await api().get('/api/admin/products').expect(401);
    });

    it('admin cria, edita e desativa um produto', async () => {
        const { token } = await createAdmin();

        const created = await api()
            .post('/api/admin/products')
            .set(auth(token))
            .send({ name: 'Curso de Testes', description: 'Aprenda testes automatizados', priceCents: 9990, imageUrl: 'https://placehold.co/1' })
            .expect(201);
        expect(created.body).toMatchObject({ priceCents: 9990, active: true });

        const updated = await api().patch(`/api/admin/products/${created.body.id}`).set(auth(token)).send({ priceCents: 7990 }).expect(200);
        expect(updated.body.priceCents).toBe(7990);

        await api().delete(`/api/admin/products/${created.body.id}`).set(auth(token)).expect(204);
        await api().get(`/api/products/${created.body.id}`).expect(404);
    });

    it('rejeita preço que não é inteiro em centavos', async () => {
        const { token } = await createAdmin();
        const res = await api()
            .post('/api/admin/products')
            .set(auth(token))
            .send({ name: 'Produto', description: 'Descrição válida aqui', priceCents: 49.9, imageUrl: 'https://placehold.co/1' })
            .expect(400);
        expect(res.body.issues[0].path).toBe('priceCents');
    });
});

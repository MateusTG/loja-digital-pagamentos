import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../../src/app';
import { db } from '../../src/prisma/db';
import { hashPassword } from '../../src/lib/password';
import { signToken } from '../../src/lib/jwt';
import { randomPassword } from '../fixtures';

export const app = createApp();
export const api = () => request(app);

/** Cria um cliente pela API (exercita o cadastro de verdade) e devolve token + id. */
export async function registerCustomer() {
    const email = `cliente-${randomUUID()}@teste.com`;
    const password = randomPassword();
    const res = await api()
        .post('/api/auth/register')
        .send({ name: 'Cliente de Teste', email, password })
        .expect(201);
    return { token: res.body.token as string, userId: res.body.user.id as string, email, password };
}

export async function createAdmin() {
    const admin = await db.orm.public.User.create({
        name: 'Admin de Teste',
        email: `admin-${randomUUID()}@teste.com`,
        password: hashPassword(randomPassword()),
        role: 'ADMIN',
    });
    return { token: signToken({ sub: admin.id, role: 'ADMIN' }), userId: admin.id };
}

export async function createProduct(overrides: Partial<{ priceCents: number; active: boolean }> = {}) {
    return db.orm.public.Product.create({
        name: `Produto ${randomUUID().slice(0, 8)}`,
        description: 'Produto criado pelos testes automatizados',
        priceCents: overrides.priceCents ?? 4990,
        imageUrl: 'https://placehold.co/600x400',
        active: overrides.active ?? true,
    });
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

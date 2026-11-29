import { afterAll, describe, expect, it } from 'vitest';
import { db } from '../../src/prisma/db';
import { randomPassword } from '../fixtures';
import { api, auth, registerCustomer } from './helpers';

afterAll(() => db.close());

describe('Auth', () => {
    it('cadastra, devolve token e nunca expõe a senha', async () => {
        const { token, email, password } = await registerCustomer();
        expect(token).toBeTruthy();

        const me = await api().get('/api/auth/me').set(auth(token)).expect(200);
        expect(me.body).toMatchObject({ email, role: 'CUSTOMER' });
        expect(me.body).not.toHaveProperty('password');

        // A senha fica salva como hash, não em texto puro.
        const row = await db.orm.public.User.where({ email }).first();
        expect(row?.password).not.toBe(password);
        expect(row?.password).toMatch(/^[0-9a-f]+:[0-9a-f]+$/);
    });

    it('não permite e-mail duplicado (409)', async () => {
        const { email } = await registerCustomer();
        const res = await api()
            .post('/api/auth/register')
            .send({ name: 'Outro', email: email.toUpperCase(), password: randomPassword() })
            .expect(409);
        expect(res.body.error).toBe('EMAIL_IN_USE');
    });

    it('valida os campos do cadastro (400)', async () => {
        const res = await api().post('/api/auth/register').send({ name: 'A', email: 'invalido', password: 'curta' }).expect(400);
        expect(res.body.error).toBe('VALIDATION_ERROR');
        expect(res.body.issues.map((i: { path: string }) => i.path).sort()).toEqual(['email', 'name', 'password']);
    });

    it('faz login e responde a mesma mensagem para e-mail ou senha errados', async () => {
        const { email, password } = await registerCustomer();
        await api().post('/api/auth/login').send({ email, password }).expect(200);

        const wrong = randomPassword();
        const wrongPassword = await api().post('/api/auth/login').send({ email, password: wrong }).expect(401);
        const wrongEmail = await api().post('/api/auth/login').send({ email: 'nao-existe@teste.com', password: wrong }).expect(401);
        expect(wrongPassword.body.message).toBe(wrongEmail.body.message);
    });

    it('exige token válido nas rotas protegidas', async () => {
        await api().get('/api/auth/me').expect(401);
        await api().get('/api/auth/me').set(auth('token.invalido.aqui')).expect(401);
        await api().get('/api/auth/me').set({ Authorization: 'Basic abc' }).expect(401);
    });

    it('responde 400 para JSON malformado', async () => {
        const res = await api().post('/api/auth/login').set('Content-Type', 'application/json').send('{oops').expect(400);
        expect(res.body.error).toBe('INVALID_JSON');
    });
});

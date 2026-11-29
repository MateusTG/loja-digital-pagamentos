import { randomBytes } from 'node:crypto';
import { db } from '../prisma/db';
import { ConflictError, NotFoundError, UnauthorizedError } from '../lib/error';
import { isUniqueViolation } from '../lib/db-errors';
import { hashPassword, verifyPassword } from '../lib/password';
import { signToken, type Role } from '../lib/jwt';
import type { LoginInput, RegisterInput } from '../schemas/auth.schema';

type UserRow = {
    id: string;
    name: string;
    email: string;
    phoneNumber: string | null;
    role: Role;
    createdAt: Date;
    password: string;
};

/** Nunca devolve o hash da senha. */
export const toPublicUser = ({ password: _password, ...user }: UserRow) => user;

export type PublicUser = ReturnType<typeof toPublicUser>;

// Hash "de mentira" usado quando o e-mail não existe: o login leva o mesmo tempo
// nos dois casos e não revela quais e-mails estão cadastrados (ataque de enumeração).
const DUMMY_HASH = hashPassword(randomBytes(32).toString('hex'));

export class AuthService {
    private readonly users = db.orm.public.User;

    async register(input: RegisterInput): Promise<{ token: string; user: PublicUser }> {
        const existing = await this.users.where({ email: input.email }).first();
        if (existing) {
            throw new ConflictError('EMAIL_IN_USE', 'Este e-mail já está cadastrado');
        }

        let created: UserRow;
        try {
            created = await this.users.create({
                name: input.name,
                email: input.email,
                phoneNumber: input.phoneNumber ?? null,
                password: hashPassword(input.password),
            });
        } catch (error) {
            // Duas requisições simultâneas com o mesmo e-mail: a constraint @unique segura a segunda.
            if (isUniqueViolation(error)) throw new ConflictError('EMAIL_IN_USE', 'Este e-mail já está cadastrado');
            throw error;
        }

        return { token: signToken({ sub: created.id, role: created.role }), user: toPublicUser(created) };
    }

    async login({ email, password }: LoginInput): Promise<{ token: string; user: PublicUser }> {
        const user = await this.users.where({ email }).first();
        const valid = verifyPassword(password, user?.password ?? DUMMY_HASH);
        if (!user || !valid) {
            // Mesma mensagem nos dois casos: não dizemos se foi o e-mail ou a senha.
            throw new UnauthorizedError('E-mail ou senha inválidos');
        }
        return { token: signToken({ sub: user.id, role: user.role }), user: toPublicUser(user) };
    }

    async me(userId: string): Promise<PublicUser> {
        const user = await this.users.where({ id: userId }).first();
        if (!user) throw new NotFoundError('Usuário');
        return toPublicUser(user);
    }
}

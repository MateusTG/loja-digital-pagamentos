import type { Request, Response } from 'express';
import { AuthService } from '../services/auth.service';
import { currentUser } from '../middlewares/authenticate';
import type { LoginInput, RegisterInput } from '../schemas/auth.schema';

const authService = new AuthService();

// O body já chega validado pelo middleware validate().
export class AuthController {
    static async register(req: Request<object, unknown, RegisterInput>, res: Response) {
        const result = await authService.register(req.body);
        res.status(201).json(result);
    }

    static async login(req: Request<object, unknown, LoginInput>, res: Response) {
        const result = await authService.login(req.body);
        res.json(result);
    }

    static async me(req: Request, res: Response) {
        const user = await authService.me(currentUser(req).id);
        res.json(user);
    }
}

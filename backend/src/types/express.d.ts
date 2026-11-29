import 'express';
import type { Role } from '../lib/jwt';

declare module 'express-serve-static-core' {
    interface Request {
        /** Preenchido pelo middleware authenticate. */
        user?: { id: string; role: Role };
    }
}

import type { Role } from '@loja/shared';

// Ensina o TypeScript que, depois do middleware requireAuth, existe `req.user`.
declare module 'express-serve-static-core' {
  interface Request {
    user?: { id: string; role: Role };
  }
}

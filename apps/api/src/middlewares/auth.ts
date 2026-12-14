import type { NextFunction, Request, Response } from 'express';
import type { Role } from '@loja/shared';
import { forbidden, unauthorized } from '../lib/errors.js';
import { verifySessionToken } from '../lib/jwt.js';
import { prisma } from '../lib/prisma.js';
import { SESSION_COOKIE } from '../lib/session-cookie.js';

/** Exige um usuário logado. Preenche `req.user` com { id, role }. */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token: unknown = req.cookies?.[SESSION_COOKIE];
  if (typeof token !== 'string') throw unauthorized();

  const userId = await verifySessionToken(token);
  if (!userId) throw unauthorized('Sessão inválida ou expirada. Faça login novamente.');

  // Confere no banco: a conta pode ter sido excluída depois que o token foi emitido.
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: { id: true, role: true },
  });
  if (!user) throw unauthorized('Sessão inválida ou expirada. Faça login novamente.');

  req.user = user;
  next();
}

/**
 * Exige um dos perfis informados. Use DEPOIS de requireAuth:
 *   router.use(requireAuth, requireRole('ADMIN'))
 */
export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw unauthorized();
    if (!roles.includes(req.user.role)) throw forbidden();
    next();
  };
}

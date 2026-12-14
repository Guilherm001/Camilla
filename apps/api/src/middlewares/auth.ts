import type { NextFunction, Request, Response } from 'express';
import type { Role } from '@loja/shared';
import { forbidden, unauthorized } from '../lib/errors.js';
import { verifySessionToken } from '../lib/jwt.js';
import { prisma } from '../lib/prisma.js';
import { SESSION_COOKIE } from '../lib/session-cookie.js';

const SESSION_EXPIRED = 'Sessão inválida ou expirada. Faça login novamente.';

/** Exige um usuário logado. Preenche `req.user` com { id, role }. */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token: unknown = req.cookies?.[SESSION_COOKIE];
  if (typeof token !== 'string') throw unauthorized();

  const claims = await verifySessionToken(token);
  if (!claims) throw unauthorized(SESSION_EXPIRED);

  // Confere no banco: a conta pode ter sido excluída, ou a senha trocada
  // (versão de sessão diferente), depois que o token foi emitido.
  const user = await prisma.user.findFirst({
    where: { id: claims.userId, deletedAt: null },
    select: { id: true, role: true, sessionVersion: true },
  });
  if (!user || user.sessionVersion !== claims.version) throw unauthorized(SESSION_EXPIRED);

  req.user = { id: user.id, role: user.role };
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

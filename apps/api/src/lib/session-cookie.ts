import type { CookieOptions, Response } from 'express';
import { env } from '../config/env.js';
import { SESSION_DURATION_SECONDS, signSessionToken } from './jwt.js';
import { prisma } from './prisma.js';

export const SESSION_COOKIE = 'mylla_session';

const cookieOptions: CookieOptions = {
  httpOnly: true, // JavaScript da página não consegue ler (protege contra XSS)
  secure: env.NODE_ENV === 'production', // só via HTTPS em produção
  sameSite: 'lax', // não é enviado em POSTs vindos de outros sites (protege contra CSRF)
  path: '/',
};

/**
 * Inicia (ou renova) a sessão: cria um token com a versão de sessão ATUAL do
 * usuário e grava no cookie. Usado no login, no cadastro e depois de trocar a senha.
 */
export async function startSession(res: Response, userId: string) {
  const { sessionVersion } = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { sessionVersion: true },
  });
  const token = await signSessionToken({ userId, version: sessionVersion });
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_DURATION_SECONDS * 1000 });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE, cookieOptions);
}

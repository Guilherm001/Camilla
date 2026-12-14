import type { CookieOptions, Response } from 'express';
import { env } from '../config/env.js';
import { SESSION_DURATION_SECONDS } from './jwt.js';

export const SESSION_COOKIE = 'mylla_session';

const cookieOptions: CookieOptions = {
  httpOnly: true, // JavaScript da página não consegue ler (protege contra XSS)
  secure: env.NODE_ENV === 'production', // só via HTTPS em produção
  sameSite: 'lax', // não é enviado em POSTs vindos de outros sites (protege contra CSRF)
  path: '/',
};

export function setSessionCookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_DURATION_SECONDS * 1000 });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE, cookieOptions);
}

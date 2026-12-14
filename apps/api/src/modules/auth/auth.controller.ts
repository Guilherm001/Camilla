import type { Request, Response } from 'express';
import type { LoginInput, RegisterData } from '@loja/shared';
import { signSessionToken } from '../../lib/jwt.js';
import { clearSessionCookie, setSessionCookie } from '../../lib/session-cookie.js';
import * as authService from './auth.service.js';

// O "controller" traduz HTTP <-> service: lê o que precisa do req,
// chama o service e monta a resposta. O body já chega validado pelo validateBody.

export async function register(req: Request, res: Response) {
  const user = await authService.register(req.body as RegisterData);
  setSessionCookie(res, await signSessionToken(user.id)); // já entra logado após o cadastro
  res.status(201).json({ user });
}

export async function login(req: Request, res: Response) {
  const user = await authService.login(req.body as LoginInput);
  setSessionCookie(res, await signSessionToken(user.id));
  res.json({ user });
}

export function logout(_req: Request, res: Response) {
  clearSessionCookie(res);
  res.status(204).end();
}

export async function me(req: Request, res: Response) {
  const user = await authService.getMe(req.user!.id);
  res.json({ user });
}

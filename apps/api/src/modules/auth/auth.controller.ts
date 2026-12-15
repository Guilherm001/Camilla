import type { Request, Response } from 'express';
import type {
  AuthOptions,
  ForgotPasswordInput,
  LoginInput,
  RegisterData,
  ResetPasswordInput,
} from '@loja/shared';
import { clearSessionCookie, startSession } from '../../lib/session-cookie.js';
import * as authService from './auth.service.js';
import * as passwordResetService from './password-reset.service.js';

// O "controller" traduz HTTP <-> service: lê o que precisa do req,
// chama o service e monta a resposta. O body já chega validado pelo validateBody.

export async function register(req: Request, res: Response) {
  const user = await authService.register(req.body as RegisterData);
  await startSession(res, user.id); // já entra logado após o cadastro
  res.status(201).json({ user });
}

export async function login(req: Request, res: Response) {
  const user = await authService.login(req.body as LoginInput);
  await startSession(res, user.id);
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

export function options(_req: Request, res: Response) {
  const body: AuthOptions = { passwordReset: passwordResetService.isPasswordResetAvailable() };
  res.json(body);
}

export async function forgotPassword(req: Request, res: Response) {
  const { email } = req.body as ForgotPasswordInput;
  await passwordResetService.requestPasswordReset(email);
  // Sempre a mesma resposta, tenha ou não conta com este e-mail
  res.status(202).json({ ok: true });
}

export async function resetPassword(req: Request, res: Response) {
  const userId = await passwordResetService.resetPassword(req.body as ResetPasswordInput);
  await startSession(res, userId); // já entra logada com a senha nova
  const user = await authService.getMe(userId);
  res.json({ user });
}

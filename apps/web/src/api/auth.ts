import type {
  AuthOptions,
  ForgotPasswordInput,
  LoginInput,
  PublicUser,
  RegisterData,
  ResetPasswordInput,
} from '@loja/shared';
import { ApiRequestError, api } from './client';

type UserResponse = { user: PublicUser };

export async function login(input: LoginInput) {
  const { user } = await api<UserResponse>('/auth/login', { method: 'POST', body: input });
  return user;
}

export async function register(input: RegisterData) {
  const { user } = await api<UserResponse>('/auth/register', { method: 'POST', body: input });
  return user;
}

export function logout() {
  return api<void>('/auth/logout', { method: 'POST' });
}

/** Usuário logado, ou null se ninguém estiver logado. */
export async function getMe(): Promise<PublicUser | null> {
  try {
    const { user } = await api<UserResponse>('/auth/me');
    return user;
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 401) return null;
    throw error;
  }
}

/** O que está ligado no login (ex.: "Esqueci minha senha" depende de a loja enviar e-mails). */
export function getAuthOptions() {
  return api<AuthOptions>('/auth/options');
}

/** Pede o link de nova senha. A resposta é a mesma tendo ou não conta com o e-mail. */
export function forgotPassword(input: ForgotPasswordInput) {
  return api<{ ok: true }>('/auth/forgot-password', { method: 'POST', body: input });
}

/** Troca a senha pelo link do e-mail; a API já deixa a pessoa logada. */
export async function resetPassword(input: ResetPasswordInput) {
  const { user } = await api<UserResponse>('/auth/reset-password', {
    method: 'POST',
    body: input,
  });
  return user;
}

import type { LoginInput, PublicUser, RegisterData } from '@loja/shared';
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

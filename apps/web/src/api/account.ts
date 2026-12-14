import type {
  Address,
  AddressInput,
  ChangeEmailInput,
  ChangePasswordInput,
  DeleteAccountInput,
  PublicUser,
  UpdateProfileInput,
} from '@loja/shared';
import { api } from './client';

type UserResponse = { user: PublicUser };

export async function updateProfile(input: UpdateProfileInput) {
  return (await api<UserResponse>('/me', { method: 'PATCH', body: input })).user;
}

export async function changeEmail(input: ChangeEmailInput) {
  return (await api<UserResponse>('/me/email', { method: 'PATCH', body: input })).user;
}

export function changePassword(input: ChangePasswordInput) {
  return api<void>('/me/password', { method: 'PATCH', body: input });
}

export function deleteAccount(input: DeleteAccountInput) {
  return api<void>('/me', { method: 'DELETE', body: input });
}

export async function listAddresses() {
  return (await api<{ addresses: Address[] }>('/me/addresses')).addresses;
}

export async function saveAddress({ id, ...input }: AddressInput & { id?: string }) {
  const { address } = id
    ? await api<{ address: Address }>(`/me/addresses/${id}`, { method: 'PUT', body: input })
    : await api<{ address: Address }>('/me/addresses', { method: 'POST', body: input });
  return address;
}

export function deleteAddress(id: string) {
  return api<void>(`/me/addresses/${id}`, { method: 'DELETE' });
}

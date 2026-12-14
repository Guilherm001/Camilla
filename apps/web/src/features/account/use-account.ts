import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as accountApi from '../../api/account';
import { sessionQueryKey } from '../auth/use-session';

const addressesQueryKey = ['addresses'] as const;

/** Salvar perfil/e-mail devolve o usuário atualizado: já colocamos na sessão. */
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: accountApi.updateProfile,
    onSuccess: (user) => queryClient.setQueryData(sessionQueryKey, user),
  });
}

export function useChangeEmail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: accountApi.changeEmail,
    onSuccess: (user) => queryClient.setQueryData(sessionQueryKey, user),
  });
}

export function useChangePassword() {
  return useMutation({ mutationFn: accountApi.changePassword });
}

export function useDeleteAccount() {
  return useMutation({ mutationFn: accountApi.deleteAccount });
}

export function useAddresses() {
  return useQuery({ queryKey: addressesQueryKey, queryFn: accountApi.listAddresses });
}

/** Depois de criar/editar/apagar, a lista é buscada de novo (o "padrão" pode ter mudado). */
export function useSaveAddress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: accountApi.saveAddress,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: addressesQueryKey }),
  });
}

export function useDeleteAddress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: accountApi.deleteAddress,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: addressesQueryKey }),
  });
}

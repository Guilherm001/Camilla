import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as authApi from '../../api/auth';

// A sessão (quem está logado) fica no cache do TanStack Query, na chave ['session'].
// Qualquer componente que chame useSession() lê o mesmo valor, e quando o login
// ou o logout atualizam esse cache, todas as telas se atualizam sozinhas.
// Por isso não precisamos de um Context próprio só para isso.

export const sessionQueryKey = ['session'] as const;

export function useSession() {
  const query = useQuery({
    queryKey: sessionQueryKey,
    queryFn: authApi.getMe,
    staleTime: 5 * 60 * 1000, // considera "fresco" por 5 min antes de perguntar de novo
  });

  const user = query.data ?? null;
  return {
    user,
    isAdmin: user?.role === 'ADMIN',
    isLoading: query.isPending,
  };
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.login,
    onSuccess: (user) => queryClient.setQueryData(sessionQueryKey, user),
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.register,
    onSuccess: (user) => queryClient.setQueryData(sessionQueryKey, user),
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.logout,
    onSettled: () => {
      queryClient.clear(); // apaga do cache tudo que era da pessoa que saiu
      queryClient.setQueryData(sessionQueryKey, null);
    },
  });
}

/** O que está ligado no login. Muda só quando a API reinicia, então não precisa reconsultar. */
export function useAuthOptions() {
  return useQuery({
    queryKey: ['auth-options'],
    queryFn: authApi.getAuthOptions,
    staleTime: Infinity,
  });
}

export function useForgotPassword() {
  return useMutation({ mutationFn: authApi.forgotPassword });
}

export function useResetPassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.resetPassword,
    onSuccess: (user) => {
      queryClient.clear(); // dados de quem estava logado antes (se houver) saem do cache
      queryClient.setQueryData(sessionQueryKey, user);
    },
  });
}

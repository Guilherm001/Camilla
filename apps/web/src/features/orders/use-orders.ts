import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { OrderListQuery } from '@loja/shared';
import * as ordersApi from '../../api/orders';
import { sessionQueryKey } from '../auth/use-session';

export const orderKeys = {
  all: ['orders'] as const,
  list: (query: OrderListQuery) => ['orders', 'list', query] as const,
  detail: (number: number) => ['orders', 'detail', number] as const,
};

/** Lista "Meus pedidos" (paginada). */
export function useMyOrders(query: OrderListQuery) {
  return useQuery({
    queryKey: orderKeys.list(query),
    queryFn: () => ordersApi.listMyOrders(query),
    placeholderData: keepPreviousData,
  });
}

export function useMyOrder(number: number) {
  return useQuery({
    queryKey: orderKeys.detail(number),
    queryFn: () => ordersApi.getMyOrder(number),
    enabled: Number.isSafeInteger(number) && number > 0,
    retry: false, // 404 não melhora tentando de novo
  });
}

export function useCreateOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ordersApi.createOrder,
    onSuccess: (order) => {
      // A página de confirmação já abre com o pedido, sem esperar outra requisição
      queryClient.setQueryData(orderKeys.detail(order.number), order);
      void queryClient.invalidateQueries({ queryKey: [...orderKeys.all, 'list'] });
      // O CPF pode ter sido salvo no perfil agora
      void queryClient.invalidateQueries({ queryKey: sessionQueryKey });
    },
  });
}

import type {
  CheckoutInput,
  OrderDetail,
  OrderListQuery,
  OrderSummary,
  Paginated,
} from '@loja/shared';
import { api, toQueryString } from './client';

/** Finaliza a compra. A API recalcula tudo e devolve o pedido criado. */
export async function createOrder(input: CheckoutInput) {
  return (await api<{ order: OrderDetail }>('/orders', { method: 'POST', body: input })).order;
}

export function listMyOrders(query: OrderListQuery) {
  return api<Paginated<OrderSummary>>(`/orders${toQueryString(query)}`);
}

export async function getMyOrder(number: number) {
  return (await api<{ order: OrderDetail }>(`/orders/${number}`)).order;
}

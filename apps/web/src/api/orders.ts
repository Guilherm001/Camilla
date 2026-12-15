import type {
  CheckoutInput,
  CouponCheckInput,
  CouponCheckResult,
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

/** Confere o cupom para a sacola (o desconto que aparece no resumo). */
export async function checkCoupon(input: CouponCheckInput) {
  return (
    await api<{ coupon: CouponCheckResult }>('/coupons/check', { method: 'POST', body: input })
  ).coupon;
}

export function listMyOrders(query: OrderListQuery) {
  return api<Paginated<OrderSummary>>(`/orders${toQueryString(query)}`);
}

export async function getMyOrder(number: number) {
  return (await api<{ order: OrderDetail }>(`/orders/${number}`)).order;
}

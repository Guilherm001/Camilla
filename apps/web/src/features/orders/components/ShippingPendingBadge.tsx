import type { OrderStatus } from '@loja/shared';

type PendingInfo = { shippingPending: boolean; status: OrderStatus };

/**
 * Motoboy/Uber esperando a loja informar o valor do frete. Pedido cancelado
 * não conta: ele não vai mais ser pago.
 */
export function isWaitingShipping(order: PendingInfo) {
  return order.shippingPending && order.status === 'AWAITING_PAYMENT';
}

/** Etiqueta "Frete a definir", ao lado da situação nas listas de pedidos. */
export function ShippingPendingBadge({ order }: { order: PendingInfo }) {
  if (!isWaitingShipping(order)) return null;
  return (
    <span className="inline-flex rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-orange-900">
      Frete a definir
    </span>
  );
}

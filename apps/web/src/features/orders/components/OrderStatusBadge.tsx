import { ORDER_STATUS_LABELS, type OrderStatus } from '@loja/shared';

const colors: Record<OrderStatus, string> = {
  AWAITING_PAYMENT: 'bg-amber-100 text-amber-900',
  PAID: 'bg-sky-100 text-sky-900',
  PREPARING: 'bg-sky-100 text-sky-900',
  SHIPPED: 'bg-brand-100 text-brand-900',
  DELIVERED: 'bg-emerald-100 text-emerald-900',
  CANCELED: 'bg-stone-200 text-stone-700',
};

/** Etiqueta colorida com a situação do pedido ("Aguardando pagamento", "Enviado"…). */
export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${colors[status]}`}
    >
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}

import { ORDER_TRANSITIONS, type OrderStatus } from '@loja/shared';

export type OrderAction = {
  /** Situação para onde o pedido vai */
  to: OrderStatus;
  /** Texto do botão */
  label: string;
  /** Título da janela de confirmação */
  title: string;
  /** Explicação na janela de confirmação */
  description: string;
  /** Pede o código de rastreio (obrigatório) */
  needsTracking: boolean;
  /** Ação que não tem volta e desfaz a venda: botão vermelho */
  danger: boolean;
};

const actions: Record<Exclude<OrderStatus, 'AWAITING_PAYMENT'>, Omit<OrderAction, 'to'>> = {
  PAID: {
    label: 'Marcar como pago',
    title: 'Marcar o pedido como pago?',
    description:
      'Use só se você confirmou o pagamento por fora do site (por exemplo, um Pix combinado pelo WhatsApp). Pagamentos feitos pelo Mercado Pago mudam a situação sozinhos.',
    needsTracking: false,
    danger: false,
  },
  PREPARING: {
    label: 'Começar a preparar',
    title: 'Começar a preparar o pedido?',
    description: 'A cliente verá que o pedido está em preparação.',
    needsTracking: false,
    danger: false,
  },
  SHIPPED: {
    label: 'Marcar como enviado',
    title: 'Marcar o pedido como enviado?',
    description: 'Informe o código de rastreio: a cliente vai vê-lo em "Meus pedidos".',
    needsTracking: true,
    danger: false,
  },
  DELIVERED: {
    label: 'Marcar como entregue',
    title: 'Marcar o pedido como entregue?',
    description: 'Depois disso, a situação do pedido não muda mais.',
    needsTracking: false,
    danger: false,
  },
  CANCELED: {
    label: 'Cancelar pedido',
    title: 'Cancelar o pedido?',
    description: 'As peças voltam ao estoque. Isso não pode ser desfeito.',
    needsTracking: false,
    danger: true,
  },
};

/** Status em que a cliente já pagou: cancelar exige devolver o dinheiro. */
const PAID_STATUSES: readonly OrderStatus[] = ['PAID', 'PREPARING'];

/**
 * As ações disponíveis para um pedido nesta situação, na ordem em que devem
 * aparecer (a que avança o pedido primeiro, cancelar por último).
 */
export function orderActionsFor(
  status: OrderStatus,
  { shippingPending = false }: { shippingPending?: boolean } = {},
): OrderAction[] {
  return (
    ORDER_TRANSITIONS[status]
      .filter((to): to is keyof typeof actions => to !== 'AWAITING_PAYMENT')
      // Motoboy sem valor: a loja precisa informar o frete antes de receber.
      .filter((to) => !(shippingPending && to === 'PAID'))
      .map((to) => {
        const action = { to, ...actions[to] };
        if (to === 'CANCELED' && PAID_STATUSES.includes(status)) {
          action.description +=
            ' A cliente já pagou: lembre-se de devolver o dinheiro pelo Mercado Pago (o site não faz o reembolso sozinho).';
        }
        return action;
      })
      .sort((a, b) => Number(a.danger) - Number(b.danger))
  );
}

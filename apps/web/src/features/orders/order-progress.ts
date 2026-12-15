import type { OrderDetail, OrderStatus } from '@loja/shared';

// Regras do "andamento" do pedido que a cliente vê, separadas da tela para
// poderem ser testadas sozinhas.

/** As etapas do caminho normal de um pedido, na ordem. */
const STEPS = [
  { status: 'AWAITING_PAYMENT', label: 'Pedido feito' },
  { status: 'PAID', label: 'Pago' },
  { status: 'PREPARING', label: 'Em preparação' },
  { status: 'SHIPPED', label: 'Enviado' },
  { status: 'DELIVERED', label: 'Entregue' },
] as const satisfies readonly { status: OrderStatus; label: string }[];

export type ProgressStep = {
  label: string;
  /** done = já passou; current = onde o pedido está agora; todo = ainda vai acontecer */
  state: 'done' | 'current' | 'todo';
  /** Quando a etapa aconteceu (ISO 8601); null se ainda não aconteceu */
  date: string | null;
};

type ProgressOrder = Pick<
  OrderDetail,
  'status' | 'createdAt' | 'paidAt' | 'shippedAt' | 'deliveredAt' | 'events'
>;

/**
 * As 5 etapas com a situação de cada uma. Pedido cancelado não tem barra de
 * progresso (devolve null): a tela mostra um aviso no lugar.
 */
export function orderProgress(order: ProgressOrder): ProgressStep[] | null {
  if (order.status === 'CANCELED') return null;
  const currentIndex = STEPS.findIndex((step) => step.status === order.status);
  // Entregue é o fim do caminho: todas as etapas ficam concluídas
  const finished = order.status === 'DELIVERED';

  return STEPS.map((step, index) => ({
    label: step.label,
    state: index < currentIndex || finished ? 'done' : index === currentIndex ? 'current' : 'todo',
    date: index <= currentIndex ? stepDate(order, step.status) : null,
  }));
}

/** A data de cada etapa: os campos do pedido ou, se faltar, o histórico. */
function stepDate(order: ProgressOrder, status: OrderStatus): string | null {
  const fromField = {
    AWAITING_PAYMENT: order.createdAt,
    PAID: order.paidAt,
    PREPARING: null,
    SHIPPED: order.shippedAt,
    DELIVERED: order.deliveredAt,
    CANCELED: null,
  }[status];
  if (fromField) return fromField;
  // O mais recente, caso a situação tenha se repetido
  const events = order.events.filter((event) => event.status === status);
  return events.at(-1)?.createdAt ?? null;
}

/** Uma frase curta explicando para a cliente o que está acontecendo agora. */
export const ORDER_STATUS_HINTS: Record<OrderStatus, string> = {
  AWAITING_PAYMENT: 'Estamos esperando a confirmação do pagamento.',
  PAID: 'Pagamento confirmado! Logo vamos separar as suas peças.',
  PREPARING: 'Estamos preparando o seu pedido com carinho.',
  SHIPPED: 'O seu pedido está a caminho.',
  DELIVERED: 'Pedido entregue. Aproveite as suas peças!',
  CANCELED: 'Este pedido foi cancelado.',
};

/** Soma dias úteis (pula sábado e domingo; feriados não entram na conta). */
export function addBusinessDays(start: Date, days: number) {
  const date = new Date(start);
  let added = 0;
  while (added < days) {
    date.setDate(date.getDate() + 1);
    const weekDay = date.getDay();
    if (weekDay !== 0 && weekDay !== 6) added++;
  }
  return date;
}

const shortDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });

/**
 * Previsão de entrega depois do envio, pelo prazo do frete:
 * "entre 18/12 e 23/12" ou "até 18/12". null se não estiver a caminho ou
 * se o prazo não for conhecido (ex.: motoboy).
 */
export function deliveryForecast(
  order: Pick<OrderDetail, 'status' | 'shippedAt' | 'shippingDays'>,
): string | null {
  if (order.status !== 'SHIPPED' || !order.shippedAt || !order.shippingDays) return null;
  const shipped = new Date(order.shippedAt);
  const first = shortDate.format(addBusinessDays(shipped, order.shippingDays.min));
  const last = shortDate.format(addBusinessDays(shipped, order.shippingDays.max));
  return first === last ? `até ${last}` : `entre ${first} e ${last}`;
}

/** Página do Melhor Rastreio, que acompanha Correios e outras transportadoras. */
export function trackingUrl(code: string) {
  return `https://www.melhorrastreio.com.br/rastreio/${encodeURIComponent(code.trim())}`;
}

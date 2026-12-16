import type { OrderStatus } from '../schemas/orders.js';

/** Um pedido na lista "Meus pedidos". */
export type OrderSummary = {
  id: string;
  number: number;
  status: OrderStatus;
  totalCents: number;
  itemCount: number;
  /** Foto do primeiro item, para a lista ficar mais visual. */
  imageUrl: string | null;
  /** Motoboy/Uber: a loja ainda vai informar o valor do frete (o pedido espera, sem vencer) */
  shippingPending: boolean;
  createdAt: string;
};

export type OrderItemView = {
  id: string;
  productName: string;
  /** null se o produto foi desativado (o item continua no pedido, sem link). */
  productSlug: string | null;
  variantLabel: string | null;
  imageUrl: string | null;
  unitPriceCents: number;
  quantity: number;
  totalCents: number;
};

/** Uma mudança de situação no histórico do pedido. */
export type OrderEventView = {
  id: string;
  status: OrderStatus;
  note: string | null;
  createdAt: string;
};

/** O pedido completo, como foi no momento da compra. */
export type OrderDetail = Omit<OrderSummary, 'imageUrl' | 'itemCount'> & {
  subtotalCents: number;
  shippingCents: number;
  /** Cupom usado no pedido (null = sem cupom) e o desconto que ele deu */
  couponCode: string | null;
  discountCents: number;
  /** Frete escolhido (ex.: "Correios PAC"); null em pedidos antigos */
  shippingService: string | null;
  /** Prazo de entrega prometido, em dias úteis; null quando não se sabe */
  shippingDays: { min: number; max: number } | null;
  /** Até quando dá para pagar (ISO 8601). null em pedidos antigos, sem prazo. */
  expiresAt: string | null;
  paidAt: string | null;
  canceledAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  trackingCode: string | null;
  /** Histórico de situações, do mais antigo para o mais novo */
  events: OrderEventView[];
  items: OrderItemView[];
  /** cpfMasked: null quando a cliente não informou o CPF (é opcional) */
  customer: { name: string; email: string; cpfMasked: string | null; phone: string | null };
  shippingAddress: {
    cep: string;
    street: string;
    number: string;
    complement: string | null;
    district: string;
    city: string;
    state: string;
  };
};

/** Um pedido na lista do painel admin: o resumo + quem comprou. */
export type AdminOrderSummary = OrderSummary & {
  customerName: string;
  customerEmail: string;
};

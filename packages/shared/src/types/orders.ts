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

/** O pedido completo, como foi no momento da compra. */
export type OrderDetail = Omit<OrderSummary, 'imageUrl' | 'itemCount'> & {
  subtotalCents: number;
  shippingCents: number;
  /** Até quando dá para pagar (ISO 8601). null em pedidos antigos, sem prazo. */
  expiresAt: string | null;
  paidAt: string | null;
  canceledAt: string | null;
  items: OrderItemView[];
  customer: { name: string; email: string; cpfMasked: string; phone: string | null };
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

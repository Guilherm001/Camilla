import { z } from 'zod';
import { cartSchema } from './cart.js';
import { cpfSchema } from './profile.js';

// ---------------------------------------------------------------------------
// Checkout: o que o front envia para criar o pedido
// ---------------------------------------------------------------------------

export const checkoutSchema = z.object({
  items: cartSchema.shape.items.min(1, 'Sua sacola está vazia'),
  addressId: z.uuid('Escolha o endereço de entrega'),
  /** Opcional. Se a cliente ainda não tem CPF no perfil e informar agora, fica salvo nele. */
  cpf: cpfSchema.optional(),
  /**
   * A opção de frete escolhida (id de POST /api/shipping/quote, ex.: "me-1").
   * Sem ela, vale o frete fixo da loja (só enquanto o frete real não está ligado).
   */
  shippingOptionId: z.string().trim().min(1).max(40).optional(),
  /**
   * O total que o cliente viu na tela. Se o preço mudar entre ver e confirmar,
   * a API recusa em vez de cobrar um valor diferente do que a pessoa aceitou.
   */
  expectedTotalCents: z.number().int().min(0),
  /** Cupom de desconto (opcional). A API confere de novo na hora de criar o pedido. */
  couponCode: z
    .string()
    .trim()
    .toUpperCase()
    .max(30)
    .optional()
    .transform((v) => v || undefined),
});

export type CheckoutInput = z.input<typeof checkoutSchema>;
export type CheckoutData = z.output<typeof checkoutSchema>;

// ---------------------------------------------------------------------------
// Status do pedido
// ---------------------------------------------------------------------------

export const ORDER_STATUSES = [
  'AWAITING_PAYMENT',
  'PAID',
  'PREPARING',
  'SHIPPED',
  'DELIVERED',
  'CANCELED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  AWAITING_PAYMENT: 'Aguardando pagamento',
  PAID: 'Pago',
  PREPARING: 'Em preparação',
  SHIPPED: 'Enviado',
  DELIVERED: 'Entregue',
  CANCELED: 'Cancelado',
};

export const orderListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).catch(1),
  pageSize: z.coerce.number().int().min(1).max(50).catch(10),
});
export type OrderListQuery = Partial<z.output<typeof orderListQuerySchema>>;

// ----- Painel admin -----

/** Filtros da lista de pedidos do admin. Valores inválidos viram o padrão (não dão erro). */
export const adminOrderListQuerySchema = z.object({
  // Número do pedido ("1001" ou "#1001"), nome ou e-mail da cliente
  search: z.string().trim().max(100).optional().catch(undefined),
  status: z.enum(ORDER_STATUSES).optional().catch(undefined),
  // ?frete=pendente: só os pedidos com motoboy esperando o valor do frete
  shippingPending: z
    .enum(['true'])
    .transform(() => true)
    .optional()
    .catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
  pageSize: z.coerce.number().int().min(1).max(100).catch(20),
});
export type AdminOrderListQuery = Partial<z.output<typeof adminOrderListQuerySchema>>;

/**
 * Para quais situações um pedido pode ir, a partir de cada uma.
 * Entregue e Cancelado são finais. Cancelar devolve as peças ao estoque.
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  AWAITING_PAYMENT: ['PAID', 'CANCELED'],
  PAID: ['PREPARING', 'CANCELED'],
  PREPARING: ['SHIPPED', 'CANCELED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELED: [],
};

export const canChangeOrderStatus = (from: OrderStatus, to: OrderStatus) =>
  ORDER_TRANSITIONS[from].includes(to);

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .optional()
    .transform((value) => value || undefined);

/** O que o admin envia para mudar a situação de um pedido. */
export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES, 'Situação inválida'),
  // Observação que a cliente também vê no histórico do pedido
  note: optionalText(500, 'Use no máximo 500 caracteres'),
  // Só faz sentido ao marcar como "Enviado"
  trackingCode: optionalText(50, 'Código de rastreio muito longo'),
});
export type UpdateOrderStatusInput = z.input<typeof updateOrderStatusSchema>;
export type UpdateOrderStatusData = z.output<typeof updateOrderStatusSchema>;

// ---------------------------------------------------------------------------
// Valor do frete por motoboy/Uber, informado pelo admin depois do pedido
// ---------------------------------------------------------------------------

export const setOrderShippingSchema = z.object({
  shippingCents: z
    .number({ error: 'Informe o valor do frete' })
    .int('Valor inválido')
    .min(0, 'O valor não pode ser negativo')
    .max(100_000, 'Valor muito alto'),
});

export type SetOrderShippingInput = z.input<typeof setOrderShippingSchema>;

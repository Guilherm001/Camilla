import type { ProductImage } from './catalog.js';

/**
 * Situação de um item da sacola, conferida no banco:
 * - ok: tudo certo
 * - reduced: pediu mais do que tem; a quantidade foi ajustada para o disponível
 * - unavailable: esgotou, foi desativado ou removido; não entra no total
 */
export type CartItemStatus = 'ok' | 'reduced' | 'unavailable';

export type CartQuoteItem = {
  variantId: string;
  status: CartItemStatus;
  /** Quantidade que vale (já ajustada). 0 quando indisponível. */
  quantity: number;
  /** Quantidade que o cliente tinha pedido. */
  requestedQuantity: number;
  /** Máximo que dá para escolher agora (o menor entre o estoque e o limite por item). */
  maxQuantity: number;
  // Os dados abaixo são null quando a variação não existe mais
  productName: string | null;
  productSlug: string | null;
  variantLabel: string | null;
  image: ProductImage | null;
  /** Preço que o cliente paga (promocional, se houver). */
  unitPriceCents: number;
  /** Preço "de", para mostrar riscado quando está em promoção. */
  originalPriceCents: number;
  totalCents: number;
};

/** Resposta de POST /api/cart/quote: a sacola com preços e estoque do momento. */
export type CartQuote = {
  items: CartQuoteItem[];
  /** Soma das unidades que valem. */
  itemCount: number;
  subtotalCents: number;
  /** A partir deste valor o frete é grátis; null quando o frete grátis está desligado */
  freeShippingFromCents: number | null;
  /** Algum item foi ajustado ou está indisponível (a tela mostra um aviso). */
  hasIssues: boolean;
};

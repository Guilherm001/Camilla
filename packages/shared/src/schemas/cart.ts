import { z } from 'zod';

// ---------------------------------------------------------------------------
// Regras da sacola e do frete (usadas pelo front e pela API)
// ---------------------------------------------------------------------------

/** Quantos produtos diferentes cabem na sacola. */
export const MAX_CART_ITEMS = 30;
/** Quantidade máxima de uma mesma variação num pedido. */
export const MAX_QUANTITY_PER_ITEM = 10;

/** Frete provisório (até a etapa de frete): R$ 15,00, grátis a partir de R$ 199,00. */
export const SHIPPING_FLAT_CENTS = 1500;
export const FREE_SHIPPING_FROM_CENTS = 19_900;

export function calculateShippingCents(subtotalCents: number) {
  if (subtotalCents === 0) return 0; // sacola vazia não tem frete
  return subtotalCents >= FREE_SHIPPING_FROM_CENTS ? 0 : SHIPPING_FLAT_CENTS;
}

/** { color: 'Dourado', size: '16' } -> "Dourado · 16" (null se a variação não tem atributos) */
export function variantLabel(variant: {
  color: string | null;
  model: string | null;
  size: string | null;
}) {
  const parts = [variant.color, variant.model, variant.size].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : null;
}

// ---------------------------------------------------------------------------
// O que o front envia: só a variação e a quantidade.
// Preço NUNCA vem do navegador (poderia ser alterado); a API busca no banco.
// ---------------------------------------------------------------------------

export const cartItemSchema = z.object({
  variantId: z.uuid('Item inválido'),
  quantity: z
    .number({ error: 'Informe a quantidade' })
    .int('Quantidade inválida')
    .min(1, 'A quantidade mínima é 1')
    .max(MAX_QUANTITY_PER_ITEM, `No máximo ${MAX_QUANTITY_PER_ITEM} unidades por item`),
});

export const cartSchema = z.object({
  items: z
    .array(cartItemSchema)
    .max(MAX_CART_ITEMS, `A sacola pode ter no máximo ${MAX_CART_ITEMS} produtos diferentes`)
    .refine(
      (items) => new Set(items.map((i) => i.variantId)).size === items.length,
      'A mesma variação aparece duas vezes na sacola',
    ),
});

export type CartItemInput = z.input<typeof cartItemSchema>;
export type CartInput = z.input<typeof cartSchema>;

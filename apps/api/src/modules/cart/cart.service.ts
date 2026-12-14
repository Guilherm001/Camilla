import {
  FREE_SHIPPING_FROM_CENTS,
  MAX_QUANTITY_PER_ITEM,
  calculateShippingCents,
  variantLabel,
  type CartInput,
  type CartQuote,
  type CartQuoteItem,
} from '@loja/shared';
import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { imageOrder } from '../products/products.dto.js';

/** Funciona com o prisma normal ou dentro de uma transação ($transaction). */
type Db = PrismaClient | Prisma.TransactionClient;

const variantSelect = {
  id: true,
  sku: true,
  color: true,
  model: true,
  size: true,
  stock: true,
  isActive: true,
  product: {
    select: {
      id: true,
      name: true,
      slug: true,
      isActive: true,
      priceCents: true,
      salePriceCents: true,
      weightGrams: true,
      images: { select: { id: true, url: true, alt: true }, orderBy: imageOrder, take: 1 },
    },
  },
} satisfies Prisma.ProductVariantSelect;

/** Item calculado, com os dados internos que o checkout também vai usar (sku, productId). */
export type PricedLine = CartQuoteItem & {
  productId: string | null;
  sku: string | null;
  weightGrams: number;
};

/**
 * Confere cada item da sacola no banco: preço atual, se ainda está à venda e quanto
 * tem em estoque. A quantidade pedida é ajustada ao que existe de verdade.
 */
export async function priceCart(items: CartInput['items'], db: Db = prisma) {
  const variants = await db.productVariant.findMany({
    where: { id: { in: items.map((item) => item.variantId) } },
    select: variantSelect,
  });
  const byId = new Map(variants.map((v) => [v.id, v]));

  // Mantém a ordem em que o cliente colocou os itens na sacola
  const lines: PricedLine[] = items.map(({ variantId, quantity: requested }) => {
    const variant = byId.get(variantId);
    const onSale = variant?.isActive && variant.product.isActive;
    const available = onSale ? Math.min(variant.stock, MAX_QUANTITY_PER_ITEM) : 0;
    const quantity = Math.min(requested, available);
    const unitPriceCents = variant?.product.salePriceCents ?? 0;

    return {
      variantId,
      status: available === 0 ? 'unavailable' : quantity < requested ? 'reduced' : 'ok',
      quantity,
      requestedQuantity: requested,
      maxQuantity: available,
      productId: variant?.product.id ?? null,
      sku: variant?.sku ?? null,
      weightGrams: variant?.product.weightGrams ?? 0,
      productName: variant?.product.name ?? null,
      productSlug: variant?.product.slug ?? null,
      variantLabel: variant ? variantLabel(variant) : null,
      image: variant?.product.images[0] ?? null,
      unitPriceCents,
      originalPriceCents: variant?.product.priceCents ?? 0,
      totalCents: unitPriceCents * quantity,
    };
  });

  const subtotalCents = lines.reduce((sum, line) => sum + line.totalCents, 0);
  const shippingCents = calculateShippingCents(subtotalCents);

  return {
    lines,
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
    subtotalCents,
    shippingCents,
    totalCents: subtotalCents + shippingCents,
    hasIssues: lines.some((line) => line.status !== 'ok'),
  };
}

/** POST /api/cart/quote — a sacola como o cliente vê (sem os dados internos). */
export async function quoteCart(items: CartInput['items']): Promise<CartQuote> {
  const { lines, ...totals } = await priceCart(items);
  return {
    items: lines.map(({ productId: _productId, sku: _sku, weightGrams: _weight, ...item }) => item),
    ...totals,
    freeShippingFromCents: FREE_SHIPPING_FROM_CENTS,
  };
}

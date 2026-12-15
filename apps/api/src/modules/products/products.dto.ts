import {
  LOW_STOCK_THRESHOLD,
  type AdminProduct,
  type AdminProductRow,
  type ProductCard,
  type ProductDetail,
  type ProductSort,
} from '@loja/shared';
import type { Prisma } from '../../generated/prisma/client.js';

// Aqui ficam os "select" (quais colunas buscar) e as funções que convertem
// o resultado do banco no formato que a API devolve.

const imageSelect = { id: true, url: true, alt: true } satisfies Prisma.ProductImageSelect;
export const imageOrder = [
  { position: 'asc' },
  { createdAt: 'asc' },
] satisfies Prisma.ProductImageOrderByWithRelationInput[];

/** Ordenações da listagem. O id no fim desempata, para a paginação ser estável. */
export const productOrderBy: Record<ProductSort, Prisma.ProductOrderByWithRelationInput[]> = {
  newest: [{ createdAt: 'desc' }, { id: 'asc' }],
  price_asc: [{ salePriceCents: 'asc' }, { id: 'asc' }],
  price_desc: [{ salePriceCents: 'desc' }, { id: 'asc' }],
  name: [{ name: 'asc' }, { id: 'asc' }],
};

// ----- Vitrine -----

export const cardSelect = {
  id: true,
  name: true,
  slug: true,
  priceCents: true,
  promoPriceCents: true,
  category: { select: { name: true, slug: true } },
  images: { select: imageSelect, orderBy: imageOrder, take: 1 }, // só a capa
  variants: { where: { isActive: true }, select: { stock: true } },
} satisfies Prisma.ProductSelect;

type CardRow = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

export function toProductCard({ images, variants, ...p }: CardRow): ProductCard {
  return { ...p, image: images[0] ?? null, inStock: variants.some((v) => v.stock > 0) };
}

export const detailSelect = {
  ...cardSelect,
  description: true,
  images: { select: imageSelect, orderBy: imageOrder },
  variants: {
    where: { isActive: true },
    orderBy: [{ createdAt: 'asc' }, { sku: 'asc' }],
    select: { id: true, color: true, size: true, model: true, stock: true },
  },
} satisfies Prisma.ProductSelect;

type DetailRow = Prisma.ProductGetPayload<{ select: typeof detailSelect }>;

/** A vitrine não mostra o número exato do estoque, só se tem e se está acabando. */
export function toProductDetail({ variants, ...p }: DetailRow): ProductDetail {
  return {
    ...p,
    inStock: variants.some((v) => v.stock > 0),
    variants: variants.map(({ stock, ...v }) => ({
      ...v,
      inStock: stock > 0,
      lowStock: stock > 0 && stock <= LOW_STOCK_THRESHOLD,
    })),
  };
}

// ----- Admin -----

export const adminRowSelect = {
  id: true,
  name: true,
  slug: true,
  priceCents: true,
  promoPriceCents: true,
  isActive: true,
  isFeatured: true,
  updatedAt: true,
  category: { select: { id: true, name: true } },
  images: { select: imageSelect, orderBy: imageOrder, take: 1 },
  variants: {
    orderBy: [{ createdAt: 'asc' }, { sku: 'asc' }],
    select: { id: true, color: true, size: true, model: true, stock: true, isActive: true },
  },
} satisfies Prisma.ProductSelect;

type AdminRow = Prisma.ProductGetPayload<{ select: typeof adminRowSelect }>;

export function toAdminProductRow({
  images,
  variants,
  updatedAt,
  ...p
}: AdminRow): AdminProductRow {
  return {
    ...p,
    image: images[0] ?? null,
    totalStock: variants.reduce((sum, v) => sum + v.stock, 0),
    variantCount: variants.length,
    outOfStockCount: variants.filter((v) => v.isActive && v.stock === 0).length,
    variants,
    updatedAt: updatedAt.toISOString(),
  };
}

export const adminProductSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  priceCents: true,
  promoPriceCents: true,
  weightGrams: true,
  isActive: true,
  isFeatured: true,
  categoryId: true,
  collections: { select: { id: true }, orderBy: { name: 'asc' } },
  createdAt: true,
  updatedAt: true,
  images: { select: imageSelect, orderBy: imageOrder },
  variants: {
    orderBy: [{ createdAt: 'asc' }, { sku: 'asc' }],
    select: {
      id: true,
      sku: true,
      color: true,
      size: true,
      model: true,
      stock: true,
      isActive: true,
    },
  },
} satisfies Prisma.ProductSelect;

type AdminProductRowFull = Prisma.ProductGetPayload<{ select: typeof adminProductSelect }>;

export function toAdminProduct({
  createdAt,
  updatedAt,
  collections,
  ...p
}: AdminProductRowFull): AdminProduct {
  return {
    ...p,
    collectionIds: collections.map((c) => c.id),
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  };
}

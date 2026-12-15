import type { Paginated, ProductCard, ProductDetail, productListQuerySchema } from '@loja/shared';
import type { z } from 'zod';
import type { Prisma } from '../../generated/prisma/client.js';
import { notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import {
  cardSelect,
  detailSelect,
  productOrderBy,
  toProductCard,
  toProductDetail,
} from './products.dto.js';
import { pickMatches } from './products.related.js';

type ListQuery = z.output<typeof productListQuerySchema>;

/** Filtros comuns da vitrine e do admin (busca por texto, categoria e coleção). */
export function buildProductFilter(
  { search, category, collection }: { search?: string; category?: string; collection?: string },
  extraSearch: Prisma.ProductWhereInput[] = [],
): Prisma.ProductWhereInput[] {
  const filters: Prisma.ProductWhereInput[] = [];
  if (category) filters.push({ category: { slug: category } });
  // Na vitrine, coleção desligada não mostra nada (como se não existisse)
  if (collection) filters.push({ collections: { some: { slug: collection, isActive: true } } });
  if (search) {
    // "insensitive": ignora maiúsculas/minúsculas ("ANEL" encontra "Anel")
    filters.push({
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        ...extraSearch,
      ],
    });
  }
  return filters;
}

/** Monta a resposta paginada: { items, page, pageSize, total, totalPages } */
export function paginate<T>(
  items: T[],
  total: number,
  page: number,
  pageSize: number,
): Paginated<T> {
  return { items, page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Vitrine: só produtos ATIVOS. */
export async function listProducts(query: ListQuery): Promise<Paginated<ProductCard>> {
  const where: Prisma.ProductWhereInput = {
    AND: [{ isActive: true }, ...buildProductFilter(query)],
  };

  // As duas consultas rodam juntas: o total (para a paginação) e a página pedida.
  const [total, rows] = await prisma.$transaction([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      select: cardSelect,
      orderBy: productOrderBy[query.sort],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);

  return paginate(rows.map(toProductCard), total, query.page, query.pageSize);
}

const matchSelect = {
  categoryId: true,
  createdAt: true,
  collections: { where: { isActive: true }, select: { id: true } },
  variants: { where: { isActive: true }, select: { color: true } },
} satisfies Prisma.ProductSelect;

/**
 * "Combina com": até 4 peças de outras categorias, com estoque, que combinam
 * pela coleção e pela cor (ver products.related.ts).
 */
export async function getProductMatches(slug: string): Promise<ProductCard[]> {
  const product = await prisma.product.findFirst({
    where: { slug, isActive: true },
    select: { id: true, ...matchSelect },
  });
  if (!product) throw notFound('Produto não encontrado');

  const candidates = await prisma.product.findMany({
    where: {
      isActive: true,
      categoryId: { not: product.categoryId },
      variants: { some: { isActive: true, stock: { gt: 0 } } },
    },
    // A seleção do card já traz as variações (só o estoque); as cores vêm à parte
    select: {
      ...cardSelect,
      ...matchSelect,
      variants: { where: { isActive: true }, select: { stock: true, color: true } },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    take: 200,
  });

  const toInfo = <P extends typeof product>(p: P) => ({
    ...p,
    collectionIds: p.collections.map((c) => c.id),
    colors: p.variants.map((v) => v.color),
  });
  const matches = pickMatches(
    toInfo(product),
    candidates.map((c) => ({ ...toInfo(c), row: c })),
  );
  return matches.map(({ row: { categoryId: _c, createdAt: _d, collections: _l, ...card } }) =>
    toProductCard(card),
  );
}

/** Favoritos: os cards dos produtos ainda ativos, na mesma ordem dos ids pedidos. */
export async function listFavorites(ids: string[]): Promise<ProductCard[]> {
  if (ids.length === 0) return [];
  const rows = await prisma.product.findMany({
    where: { id: { in: ids }, isActive: true },
    select: cardSelect,
  });
  const position = new Map(ids.map((id, index) => [id, index]));
  rows.sort((a, b) => position.get(a.id)! - position.get(b.id)!);
  return rows.map(toProductCard);
}

/** Página do produto. Produto inativo responde 404, como se não existisse. */
export async function getProductBySlug(slug: string): Promise<ProductDetail> {
  const product = await prisma.product.findFirst({
    where: { slug, isActive: true },
    select: detailSelect,
  });
  if (!product) throw notFound('Produto não encontrado');
  return toProductDetail(product);
}

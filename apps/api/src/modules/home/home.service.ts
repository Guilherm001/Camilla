import type { FeaturedProduct, HomeContent, OrderStatus } from '@loja/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { conflict } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { getPublicBanner } from '../banner/banner.service.js';
import { cardSelect, toProductCard } from '../products/products.dto.js';

/** Quantos produtos cabem na fileira da página inicial. */
export const HIGHLIGHTS_LIMIT = 12;

const FEATURED_ORDER = [
  { featuredPosition: { sort: 'asc', nulls: 'last' } },
  { updatedAt: 'desc' },
  { id: 'asc' },
] satisfies Prisma.ProductOrderByWithRelationInput[];

/** Só contam como venda os pedidos pagos (os que aguardam pagamento ou foram cancelados, não). */
const SOLD_STATUSES: OrderStatus[] = ['PAID', 'PREPARING', 'SHIPPED', 'DELIVERED'];

/**
 * A fileira de produtos da página inicial:
 * 1. os marcados como "Destaque" no painel, na ordem que a vendedora escolheu
 *    (os ainda não organizados vão para o fim, o mais recente primeiro);
 * 2. sem nenhum marcado, os mais vendidos (soma das unidades em pedidos pagos);
 * 3. sem vendas ainda, lista vazia (o site esconde a fileira).
 */
export async function getHighlights(): Promise<HomeContent['highlights']> {
  const featured = await prisma.product.findMany({
    where: { isActive: true, isFeatured: true },
    select: cardSelect,
    orderBy: FEATURED_ORDER,
    take: HIGHLIGHTS_LIMIT,
  });
  if (featured.length > 0) {
    return { title: 'Destaques', products: featured.map(toProductCard) };
  }

  const ranking = await prisma.orderItem.groupBy({
    by: ['productId'],
    where: { order: { status: { in: SOLD_STATUSES } }, product: { isActive: true } },
    _sum: { quantity: true },
    orderBy: [{ _sum: { quantity: 'desc' } }, { productId: 'asc' }],
    take: HIGHLIGHTS_LIMIT,
  });
  const products = await prisma.product.findMany({
    where: { id: { in: ranking.map((row) => row.productId) } },
    select: cardSelect,
  });
  // O banco não devolve na ordem do ranking: reordena pela posição de cada um
  const position = new Map(ranking.map((row, index) => [row.productId, index]));
  products.sort((a, b) => position.get(a.id)! - position.get(b.id)!);

  return { title: 'Mais vendidos', products: products.map(toProductCard) };
}

/** Painel: todos os destaques, na ordem da vitrine (inclusive os desativados). */
export async function listFeatured(): Promise<FeaturedProduct[]> {
  const products = await prisma.product.findMany({
    where: { isFeatured: true },
    select: { ...cardSelect, isActive: true },
    orderBy: FEATURED_ORDER,
  });
  return products.map(({ isActive, ...p }) => ({ ...toProductCard(p), isActive }));
}

/** Nova ordem dos destaques. Precisa ter todos (mesmo motivo das categorias). */
export async function reorderFeatured(ids: string[]) {
  const all = await prisma.product.findMany({ where: { isFeatured: true }, select: { id: true } });
  if (all.length !== ids.length || !all.every((p) => ids.includes(p.id))) {
    throw conflict('A lista de destaques mudou. Atualize a página e tente de novo.');
  }
  await prisma.$transaction(
    ids.map((id, index) =>
      prisma.product.update({ where: { id }, data: { featuredPosition: index + 1 } }),
    ),
  );
  return listFeatured();
}

export async function getHomeContent(): Promise<HomeContent> {
  const [banner, highlights] = await Promise.all([getPublicBanner(), getHighlights()]);
  return { banner, highlights };
}

import type { HomeContent, OrderStatus } from '@loja/shared';
import { prisma } from '../../lib/prisma.js';
import { getPublicBanner } from '../banner/banner.service.js';
import { cardSelect, toProductCard } from '../products/products.dto.js';

/** Quantos produtos cabem na fileira da página inicial. */
export const HIGHLIGHTS_LIMIT = 12;

/** Só contam como venda os pedidos pagos (os que aguardam pagamento ou foram cancelados, não). */
const SOLD_STATUSES: OrderStatus[] = ['PAID', 'PREPARING', 'SHIPPED', 'DELIVERED'];

/**
 * A fileira de produtos da página inicial:
 * 1. os marcados como "Destaque" no painel (o mais recentemente editado primeiro);
 * 2. sem nenhum marcado, os mais vendidos (soma das unidades em pedidos pagos);
 * 3. sem vendas ainda, lista vazia (o site esconde a fileira).
 */
export async function getHighlights(): Promise<HomeContent['highlights']> {
  const featured = await prisma.product.findMany({
    where: { isActive: true, isFeatured: true },
    select: cardSelect,
    orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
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

export async function getHomeContent(): Promise<HomeContent> {
  const [banner, highlights] = await Promise.all([getPublicBanner(), getHighlights()]);
  return { banner, highlights };
}

import type { PeriodListQuery, PeriodPage, PurchaseData, PurchaseView } from '@loja/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { dayOf, dayRange, noonOf } from './days.js';
import { loadVariants, quantitiesByVariant, returnToStock, takeFromStock } from './stock-lines.js';

export const PURCHASE_NOT_FOUND = 'Compra não encontrada';

const purchaseInclude = {
  items: { orderBy: { position: 'asc' } },
} satisfies Prisma.PurchaseInclude;
type PurchaseRow = Prisma.PurchaseGetPayload<{ include: typeof purchaseInclude }>;

function toView(row: PurchaseRow): PurchaseView {
  return {
    id: row.id,
    supplier: row.supplier,
    purchasedOn: dayOf(row.purchasedAt),
    extraCents: row.extraCents,
    totalCents: row.totalCents,
    notes: row.notes,
    items: row.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      variantId: item.variantId,
      productName: item.productName,
      variantLabel: item.variantLabel,
      quantity: item.quantity,
      unitCostCents: item.unitCostCents,
      totalCents: item.totalCents,
    })),
    createdAt: row.createdAt.toISOString(),
  };
}

/** Registra a compra de mercadoria: as peças entram no estoque. */
export async function createPurchase(data: PurchaseData): Promise<PurchaseView> {
  const row = await prisma.$transaction(async (tx) => {
    const variants = await loadVariants(
      tx,
      data.items.map((i) => i.variantId),
    );
    await returnToStock(tx, quantitiesByVariant(data.items));

    const items = data.items.map((item, position) => {
      const variant = variants.get(item.variantId)!;
      return {
        position,
        productId: variant.productId,
        variantId: variant.id,
        productName: variant.productName,
        variantLabel: variant.label,
        quantity: item.quantity,
        unitCostCents: item.unitCostCents,
        totalCents: item.unitCostCents * item.quantity,
      };
    });
    const itemsCents = items.reduce((sum, item) => sum + item.totalCents, 0);

    return tx.purchase.create({
      data: {
        supplier: data.supplier,
        purchasedAt: noonOf(data.purchasedOn),
        extraCents: data.extraCents,
        totalCents: itemsCents + data.extraCents,
        notes: data.notes,
        items: { create: items },
      },
      include: purchaseInclude,
    });
  });
  return toView(row);
}

type ListQuery = Required<Pick<PeriodListQuery, 'page' | 'pageSize'>> &
  Pick<PeriodListQuery, 'from' | 'to'>;

export async function listPurchases(query: ListQuery): Promise<PeriodPage<PurchaseView>> {
  const where: Prisma.PurchaseWhereInput = { purchasedAt: dayRange(query.from, query.to) };
  const [total, sum, rows] = await prisma.$transaction([
    prisma.purchase.count({ where }),
    prisma.purchase.aggregate({ where, _sum: { totalCents: true } }),
    prisma.purchase.findMany({
      where,
      include: purchaseInclude,
      orderBy: [{ purchasedAt: 'desc' }, { createdAt: 'desc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return {
    items: rows.map(toView),
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    sumCents: sum._sum.totalCents ?? 0,
  };
}

/**
 * Exclui a compra (registrada errado) e tira as peças do estoque de novo.
 * Se algumas já foram vendidas, o estoque ficaria negativo: aí recusa.
 */
export async function deletePurchase(id: string) {
  await prisma.$transaction(async (tx) => {
    const purchase = await tx.purchase.findUnique({
      where: { id },
      select: { items: { select: { variantId: true, quantity: true } } },
    });
    if (!purchase) throw notFound(PURCHASE_NOT_FOUND);
    const quantities = quantitiesByVariant(purchase.items);
    // Variação que foi apagada do produto não tem mais estoque para tirar
    const variants = await loadVariants(tx, [...quantities.keys()], { allowMissing: true });
    const existing = new Map([...quantities].filter(([variantId]) => variants.has(variantId)));
    await takeFromStock(
      tx,
      existing,
      variants,
      (name, available) =>
        `Não dá para excluir: algumas peças de "${name}" já saíram (só há ${available} no estoque). Se precisar, ajuste o estoque à mão.`,
    );
    const { count } = await tx.purchase.deleteMany({ where: { id } });
    if (count === 0) throw notFound(PURCHASE_NOT_FOUND);
  });
}

import type { ManualSaleData, ManualSaleView, PeriodListQuery, PeriodPage } from '@loja/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { badRequest, notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { dayOf, dayRange, noonOf } from './days.js';
import { loadVariants, quantitiesByVariant, returnToStock, takeFromStock } from './stock-lines.js';

export const SALE_NOT_FOUND = 'Venda não encontrada';

const saleInclude = { items: { orderBy: { position: 'asc' } } } satisfies Prisma.ManualSaleInclude;
type SaleRow = Prisma.ManualSaleGetPayload<{ include: typeof saleInclude }>;

function toView(row: SaleRow): ManualSaleView {
  return {
    id: row.id,
    number: row.number,
    customer: row.storeCustomerId
      ? { kind: 'store', id: row.storeCustomerId }
      : row.userId
        ? { kind: 'site', id: row.userId }
        : null,
    customerName: row.customerName,
    channel: row.channel,
    paymentMethod: row.paymentMethod,
    soldOn: dayOf(row.soldAt),
    subtotalCents: row.subtotalCents,
    discountCents: row.discountCents,
    shippingCents: row.shippingCents,
    totalCents: row.totalCents,
    notes: row.notes,
    items: row.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      variantId: item.variantId,
      productName: item.productName,
      variantLabel: item.variantLabel,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      totalCents: item.totalCents,
    })),
    createdAt: row.createdAt.toISOString(),
  };
}

/** A cliente escolhida: ficha da vendedora ou cliente do site. */
async function resolveCustomer(tx: Prisma.TransactionClient, customer: ManualSaleData['customer']) {
  if (!customer) return { storeCustomerId: null, userId: null, customerName: null };
  if (customer.kind === 'store') {
    const found = await tx.storeCustomer.findUnique({
      where: { id: customer.id },
      select: { name: true },
    });
    if (!found) throw badRequest('A cliente escolhida não existe mais');
    return { storeCustomerId: customer.id, userId: null, customerName: found.name };
  }
  const found = await tx.user.findFirst({
    where: { id: customer.id, deletedAt: null },
    select: { name: true },
  });
  if (!found) throw badRequest('A cliente escolhida não existe mais');
  return { storeCustomerId: null, userId: customer.id, customerName: found.name };
}

/** Registra uma venda feita fora do site. As peças do catálogo saem do estoque. */
export async function createManualSale(data: ManualSaleData): Promise<ManualSaleView> {
  const row = await prisma.$transaction(async (tx) => {
    const customer = await resolveCustomer(tx, data.customer);
    const variantIds = data.items.flatMap((i) => (i.variantId ? [i.variantId] : []));
    const variants = await loadVariants(tx, variantIds);

    await takeFromStock(tx, quantitiesByVariant(data.items), variants, (name, available) =>
      available === 0
        ? `"${name}" está sem estoque no sistema. Se a peça existe, ajuste o estoque ou registre a compra antes.`
        : `Só há ${available} de "${name}" no estoque. Ajuste a quantidade ou o estoque.`,
    );

    const items = data.items.map((item, position) => {
      const variant = item.variantId ? variants.get(item.variantId)! : null;
      return {
        position,
        productId: variant?.productId ?? null,
        variantId: variant?.id ?? null,
        productName: variant?.productName ?? item.name!,
        variantLabel: variant?.label ?? null,
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
        totalCents: item.unitPriceCents * item.quantity,
      };
    });
    const subtotalCents = items.reduce((sum, item) => sum + item.totalCents, 0);

    return tx.manualSale.create({
      data: {
        ...customer,
        channel: data.channel,
        paymentMethod: data.paymentMethod,
        soldAt: noonOf(data.soldOn),
        subtotalCents,
        discountCents: data.discountCents,
        shippingCents: data.shippingCents,
        totalCents: subtotalCents - data.discountCents + data.shippingCents,
        notes: data.notes,
        items: { create: items },
      },
      include: saleInclude,
    });
  });
  return toView(row);
}

type ListQuery = Required<Pick<PeriodListQuery, 'page' | 'pageSize'>> &
  Pick<PeriodListQuery, 'from' | 'to'>;

/** Vendas fora do site do período, das mais recentes para as mais antigas. */
export async function listManualSales(query: ListQuery): Promise<PeriodPage<ManualSaleView>> {
  const where: Prisma.ManualSaleWhereInput = { soldAt: dayRange(query.from, query.to) };
  const [total, sum, rows] = await prisma.$transaction([
    prisma.manualSale.count({ where }),
    prisma.manualSale.aggregate({ where, _sum: { totalCents: true } }),
    prisma.manualSale.findMany({
      where,
      include: saleInclude,
      orderBy: [{ soldAt: 'desc' }, { number: 'desc' }],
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

export async function getManualSale(id: string) {
  const row = await prisma.manualSale.findUnique({ where: { id }, include: saleInclude });
  if (!row) throw notFound(SALE_NOT_FOUND);
  return toView(row);
}

/** Exclui a venda (registrada errado, desistência) e devolve as peças ao estoque. */
export async function deleteManualSale(id: string) {
  await prisma.$transaction(async (tx) => {
    const sale = await tx.manualSale.findUnique({
      where: { id },
      select: { items: { select: { variantId: true, quantity: true } } },
    });
    if (!sale) throw notFound(SALE_NOT_FOUND);
    // Apaga primeiro: se duas exclusões chegarem juntas, só uma devolve o estoque
    const { count } = await tx.manualSale.deleteMany({ where: { id } });
    if (count === 0) throw notFound(SALE_NOT_FOUND);
    await returnToStock(tx, quantitiesByVariant(sale.items));
  });
}

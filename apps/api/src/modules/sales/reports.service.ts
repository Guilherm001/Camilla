import {
  ORDER_STATUS_LABELS,
  SALE_CHANNEL_LABELS,
  SALE_CHANNELS,
  type CustomerHistory,
  type ManualPaymentMethod,
  type OrderStatus,
  type ReportSource,
  type SaleChannel,
  type SalesReport,
  type SalesTotals,
} from '@loja/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { endOfDay, startOfDay } from '../coupons/coupons.rules.js';
import { addDays, dayOf, daysBetween } from './days.js';
import { STORE_CUSTOMER_NOT_FOUND } from './store-customers.service.js';

// ---------------------------------------------------------------------------
// Relatório de vendas: junta os pedidos PAGOS do site e as vendas fora do site.
// Os valores são o das PEÇAS (já com desconto): o frete cobrado da cliente vai para
// quem entrega, não é da loja. Ele aparece à parte (shippingCents), só para consulta.
// A loja é pequena, então buscamos as vendas do período e somamos aqui no código
// (mais simples de entender e de testar do que um SQL gigante).
// ---------------------------------------------------------------------------

/** Pedido do site que conta como venda: foi pago (e não foi cancelado). */
export const PAID_STATUSES: OrderStatus[] = ['PAID', 'PREPARING', 'SHIPPED', 'DELIVERED'];

const FREE_ITEMS_CATEGORY = 'Itens avulsos';

/** Uma venda, venha de onde vier, no mesmo formato. */
type Sale = {
  source: 'site' | 'manual';
  date: Date;
  customer: {
    key: string;
    kind: 'site' | 'store' | 'unknown';
    id: string | null;
    name: string;
  } | null;
  channel: SaleChannel | 'SITE';
  paymentMethod: ManualPaymentMethod | null;
  productsCents: number;
  shippingCents: number;
  totalCents: number;
  items: {
    productId: string | null;
    name: string;
    category: string;
    quantity: number;
    totalCents: number;
  }[];
};

const itemSelect = {
  productId: true,
  productName: true,
  quantity: true,
  totalCents: true,
  product: { select: { category: { select: { name: true } } } },
} as const;

type ItemRow = {
  productId: string | null;
  productName: string;
  quantity: number;
  totalCents: number;
  product: { category: { name: string } } | null;
};

const toItems = (items: ItemRow[]) =>
  items.map((item) => ({
    productId: item.productId,
    name: item.productName,
    category: item.product?.category.name ?? FREE_ITEMS_CATEGORY,
    quantity: item.quantity,
    totalCents: item.totalCents,
  }));

/** Pedidos pagos do site no período (vale o dia do pagamento; pedidos antigos sem ele, o da compra). */
function siteSalesWhere(range: { gte: Date; lte: Date }): Prisma.OrderWhereInput {
  return {
    status: { in: PAID_STATUSES },
    OR: [{ paidAt: range }, { paidAt: null, createdAt: range }],
  };
}

async function loadSales(from: string, to: string): Promise<Sale[]> {
  const range = { gte: startOfDay(from)!, lte: endOfDay(to)! };
  const [orders, manual] = await Promise.all([
    prisma.order.findMany({
      where: siteSalesWhere(range),
      select: {
        userId: true,
        customerName: true,
        paidAt: true,
        createdAt: true,
        subtotalCents: true,
        discountCents: true,
        shippingCents: true,
        totalCents: true,
        items: { select: itemSelect },
      },
    }),
    prisma.manualSale.findMany({
      where: { soldAt: range },
      select: {
        storeCustomerId: true,
        userId: true,
        customerName: true,
        channel: true,
        paymentMethod: true,
        soldAt: true,
        subtotalCents: true,
        discountCents: true,
        shippingCents: true,
        totalCents: true,
        items: { select: itemSelect },
      },
    }),
  ]);

  return [
    ...orders.map((o): Sale => ({
      source: 'site',
      date: o.paidAt ?? o.createdAt,
      customer: { key: `site:${o.userId}`, kind: 'site', id: o.userId, name: o.customerName },
      channel: 'SITE',
      paymentMethod: null,
      productsCents: o.subtotalCents - o.discountCents,
      shippingCents: o.shippingCents,
      totalCents: o.totalCents,
      items: toItems(o.items),
    })),
    ...manual.map((s): Sale => ({
      source: 'manual',
      date: s.soldAt,
      customer: s.storeCustomerId
        ? {
            key: `store:${s.storeCustomerId}`,
            kind: 'store',
            id: s.storeCustomerId,
            name: s.customerName ?? '',
          }
        : s.userId
          ? { key: `site:${s.userId}`, kind: 'site', id: s.userId, name: s.customerName ?? '' }
          : s.customerName
            ? {
                key: `name:${s.customerName.toLowerCase()}`,
                kind: 'unknown',
                id: null,
                name: s.customerName,
              }
            : null,
      channel: s.channel,
      paymentMethod: s.paymentMethod,
      productsCents: s.subtotalCents - s.discountCents,
      shippingCents: s.shippingCents,
      totalCents: s.totalCents,
      items: toItems(s.items),
    })),
  ];
}

export function totalsOf(sales: Sale[]): SalesTotals {
  const revenueCents = sales.reduce((sum, s) => sum + s.productsCents, 0);
  return {
    salesCount: sales.length,
    itemsCount: sales.reduce((sum, s) => sum + s.items.reduce((n, i) => n + i.quantity, 0), 0),
    productsCents: sales.reduce((sum, s) => sum + s.productsCents, 0),
    shippingCents: sales.reduce((sum, s) => sum + s.shippingCents, 0),
    revenueCents,
    averageTicketCents: sales.length ? Math.round(revenueCents / sales.length) : 0,
  };
}

const bySource = (sales: Sale[], source: ReportSource) =>
  source === 'all' ? sales : sales.filter((s) => s.source === source);

/** Agrupa e soma; devolve do maior para o menor. */
function rank<T, K, A extends { value: number }>(
  rows: T[],
  keyOf: (row: T) => K,
  start: (row: T) => A,
  add: (acc: A, row: T) => void,
): A[] {
  const groups = new Map<K, A>();
  for (const row of rows) {
    const key = keyOf(row);
    let acc = groups.get(key);
    if (!acc) {
      acc = start(row);
      acc.value = 0;
      groups.set(key, acc);
    }
    add(acc, row);
  }
  return [...groups.values()].sort((a, b) => b.value - a.value);
}

function topProducts(sales: Sale[]) {
  const items = sales.flatMap((s) => s.items);
  return rank(
    items,
    (i) => i.productId ?? `livre:${i.name.trim().toLowerCase()}`,
    (i) => ({
      value: 0,
      key: i.productId ?? `livre:${i.name.trim().toLowerCase()}`,
      productId: i.productId,
      name: i.name,
      quantity: 0,
      revenueCents: 0,
    }),
    (acc, i) => {
      acc.quantity += i.quantity;
      acc.revenueCents += i.totalCents;
      // Mais vendido = mais peças; no empate, quem faturou mais
      acc.value = acc.quantity * 1e9 + acc.revenueCents;
    },
  )
    .slice(0, 10)
    .map(({ value: _value, ...row }) => row);
}

function topCustomers(sales: Sale[]) {
  const withCustomer = sales.filter((s) => s.customer);
  return rank(
    withCustomer,
    (s) => s.customer!.key,
    (s) => ({
      value: 0,
      key: s.customer!.key,
      kind: s.customer!.kind,
      id: s.customer!.id,
      name: s.customer!.name,
      salesCount: 0,
      totalCents: 0,
      last: s.date,
    }),
    (acc, s) => {
      acc.salesCount += 1;
      acc.totalCents += s.productsCents;
      acc.value = acc.totalCents;
      if (s.date >= acc.last) {
        acc.last = s.date;
        if (s.customer!.name) acc.name = s.customer!.name; // o nome mais recente
      }
    },
  )
    .slice(0, 10)
    .map(({ value: _value, last, ...row }) => ({ ...row, lastPurchaseOn: dayOf(last) }));
}

function byCategory(sales: Sale[]) {
  return rank(
    sales.flatMap((s) => s.items),
    (i) => i.category,
    (i) => ({ value: 0, name: i.category, quantity: 0, revenueCents: 0 }),
    (acc, i) => {
      acc.quantity += i.quantity;
      acc.revenueCents += i.totalCents;
      acc.value = acc.revenueCents;
    },
  ).map(({ value: _value, ...row }) => row);
}

function byChannel(sales: Sale[]) {
  const label = (channel: Sale['channel']) =>
    channel === 'SITE' ? 'Site' : SALE_CHANNEL_LABELS[channel];
  const order = ['SITE', ...SALE_CHANNELS];
  return rank(
    sales,
    (s) => s.channel,
    (s) => ({
      value: 0,
      key: s.channel as string,
      label: label(s.channel),
      salesCount: 0,
      totalCents: 0,
    }),
    (acc, s) => {
      acc.salesCount += 1;
      acc.totalCents += s.productsCents;
      acc.value = acc.totalCents * 100 - order.indexOf(acc.key); // empate: ordem fixa
    },
  ).map(({ value: _value, ...row }) => row);
}

function byPaymentMethod(sales: Sale[]) {
  return rank(
    sales.filter((s) => s.paymentMethod),
    (s) => s.paymentMethod!,
    (s) => ({ value: 0, method: s.paymentMethod!, salesCount: 0, totalCents: 0 }),
    (acc, s) => {
      acc.salesCount += 1;
      acc.totalCents += s.productsCents;
      acc.value = acc.totalCents;
    },
  ).map(({ value: _value, ...row }) => row);
}

/** Até 62 dias: um ponto por dia. Mais que isso: um por mês. Períodos sem venda aparecem zerados. */
export function seriesOf(sales: Sale[], from: string, to: string): SalesReport['series'] {
  const grouping = daysBetween(from, to) <= 62 ? 'day' : 'month';
  const keyOf = (day: string) => (grouping === 'day' ? day : day.slice(0, 7));
  const points = new Map<string, { key: string; siteCents: number; manualCents: number }>();
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const key = keyOf(day);
    if (!points.has(key)) points.set(key, { key, siteCents: 0, manualCents: 0 });
  }
  for (const sale of sales) {
    const point = points.get(keyOf(dayOf(sale.date)));
    if (!point) continue;
    if (sale.source === 'site') point.siteCents += sale.productsCents;
    else point.manualCents += sale.productsCents;
  }
  return { grouping, points: [...points.values()] };
}

async function cashOut(from: string, to: string) {
  const range = { gte: startOfDay(from)!, lte: endOfDay(to)! };
  const [purchases, expenses] = await Promise.all([
    prisma.purchase.aggregate({ where: { purchasedAt: range }, _sum: { totalCents: true } }),
    prisma.expense.aggregate({ where: { spentAt: range }, _sum: { amountCents: true } }),
  ]);
  return {
    purchasesCents: purchases._sum.totalCents ?? 0,
    expensesCents: expenses._sum.amountCents ?? 0,
  };
}

export async function buildSalesReport(query: {
  from: string;
  to: string;
  source: ReportSource;
}): Promise<SalesReport> {
  const { from, to, source } = query;
  const length = daysBetween(from, to);
  const previousTo = addDays(from, -1);
  const previousFrom = addDays(previousTo, -(length - 1));

  const [all, previousAll, out] = await Promise.all([
    loadSales(from, to),
    loadSales(previousFrom, previousTo),
    cashOut(from, to),
  ]);
  const sales = bySource(all, source);
  const siteSales = all.filter((s) => s.source === 'site');
  const manualSales = all.filter((s) => s.source === 'manual');
  // O caixa considera TODAS as vendas (o filtro de origem é só para analisar as vendas),
  // sem o frete: ele é repassado a quem entrega
  const inCents = all.reduce((sum, s) => sum + s.productsCents, 0);
  const outCents = out.purchasesCents + out.expensesCents;

  return {
    from,
    to,
    source,
    totals: totalsOf(sales),
    previous: { ...totalsOf(bySource(previousAll, source)), from: previousFrom, to: previousTo },
    bySource: { site: totalsOf(siteSales), manual: totalsOf(manualSales) },
    series: seriesOf(sales, from, to),
    topProducts: topProducts(sales),
    topCustomers: topCustomers(sales),
    byCategory: byCategory(sales),
    byChannel: byChannel(sales),
    byPaymentMethod: byPaymentMethod(sales),
    cash: { inCents, ...out, outCents, balanceCents: inCents - outCents },
  };
}

// ---------------------------------------------------------------------------
// Histórico de uma cliente
// ---------------------------------------------------------------------------

export async function customerHistory(
  kind: 'site' | 'store',
  id: string,
): Promise<CustomerHistory> {
  const profile =
    kind === 'store'
      ? await prisma.storeCustomer.findUnique({
          where: { id },
          select: { name: true, phone: true, email: true, instagram: true },
        })
      : await prisma.user
          .findFirst({
            where: { id, deletedAt: null, role: 'CUSTOMER' },
            select: { name: true, phone: true, email: true },
          })
          .then((u) => (u ? { ...u, instagram: null } : null));
  if (!profile) throw notFound(STORE_CUSTOMER_NOT_FOUND);

  const [orders, manual] = await Promise.all([
    kind === 'site'
      ? prisma.order.findMany({
          where: { userId: id, status: { in: PAID_STATUSES } },
          select: {
            number: true,
            status: true,
            paidAt: true,
            createdAt: true,
            subtotalCents: true,
            discountCents: true,
            items: { select: { productName: true, quantity: true } },
          },
        })
      : [],
    prisma.manualSale.findMany({
      where: kind === 'store' ? { storeCustomerId: id } : { userId: id },
      select: {
        number: true,
        channel: true,
        soldAt: true,
        subtotalCents: true,
        discountCents: true,
        items: { select: { productName: true, quantity: true } },
      },
    }),
  ]);

  const purchases = [
    ...orders.map((o) => ({
      type: 'site' as const,
      number: o.number,
      at: o.paidAt ?? o.createdAt,
      items: o.items,
      totalCents: o.subtotalCents - o.discountCents, // sem o frete, como no relatório
      detail: `Site · ${ORDER_STATUS_LABELS[o.status]}`,
    })),
    ...manual.map((s) => ({
      type: 'manual' as const,
      number: s.number,
      at: s.soldAt,
      items: s.items,
      totalCents: s.subtotalCents - s.discountCents,
      detail: SALE_CHANNEL_LABELS[s.channel],
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  const totalSpentCents = purchases.reduce((sum, p) => sum + p.totalCents, 0);
  const favorites = new Map<string, number>();
  for (const item of purchases.flatMap((p) => p.items)) {
    favorites.set(item.productName, (favorites.get(item.productName) ?? 0) + item.quantity);
  }

  return {
    kind,
    id,
    name: profile.name,
    phone: profile.phone,
    email: profile.email,
    instagram: profile.instagram,
    salesCount: purchases.length,
    totalSpentCents,
    averageTicketCents: purchases.length ? Math.round(totalSpentCents / purchases.length) : 0,
    firstPurchaseOn: purchases.length ? dayOf(purchases.at(-1)!.at) : null,
    lastPurchaseOn: purchases.length ? dayOf(purchases[0]!.at) : null,
    favoriteProducts: [...favorites]
      .map(([name, quantity]) => ({ name, quantity }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5),
    purchases: purchases.map((p) => ({
      type: p.type,
      number: p.number,
      date: dayOf(p.at),
      itemsCount: p.items.reduce((n, i) => n + i.quantity, 0),
      totalCents: p.totalCents,
      detail: p.detail,
    })),
  };
}

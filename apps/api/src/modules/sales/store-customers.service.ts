import type {
  CustomerOption,
  Paginated,
  StoreCustomerData,
  StoreCustomerListQuery,
  StoreCustomerRow,
} from '@loja/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { paginate } from '../products/products.service.js';

export const STORE_CUSTOMER_NOT_FOUND = 'Cliente não encontrada';

type ListQuery = Required<Pick<StoreCustomerListQuery, 'page' | 'pageSize'>> &
  Pick<StoreCustomerListQuery, 'search'>;

/** Busca por nome, telefone, e-mail ou @ do Instagram. */
function searchFilter(search?: string): Prisma.StoreCustomerWhereInput {
  if (!search) return {};
  const digits = search.replace(/\D/g, '');
  return {
    OR: [
      { name: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
      { instagram: { contains: search.replace(/^@/, ''), mode: 'insensitive' } },
      ...(digits.length >= 4 ? [{ phone: { contains: digits } }] : []),
    ],
  };
}

type Row = Prisma.StoreCustomerGetPayload<object>;

function toRow(
  row: Row,
  stats?: { count: number; total: number; last: Date | null },
): StoreCustomerRow {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    instagram: row.instagram,
    notes: row.notes,
    salesCount: stats?.count ?? 0,
    totalSpentCents: stats?.total ?? 0,
    lastPurchaseAt: stats?.last?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Clientes cadastradas pela vendedora, em ordem alfabética, com quanto já compraram. */
export async function listStoreCustomers(query: ListQuery): Promise<Paginated<StoreCustomerRow>> {
  const where = searchFilter(query.search);
  const [total, rows] = await prisma.$transaction([
    prisma.storeCustomer.count({ where }),
    prisma.storeCustomer.findMany({
      where,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  const stats = await prisma.manualSale.groupBy({
    by: ['storeCustomerId'],
    where: { storeCustomerId: { in: rows.map((r) => r.id) } },
    _count: { _all: true },
    _sum: { totalCents: true },
    _max: { soldAt: true },
  });
  const byId = new Map(
    stats.map((s) => [
      s.storeCustomerId,
      { count: s._count._all, total: s._sum.totalCents ?? 0, last: s._max.soldAt },
    ]),
  );
  return paginate(
    rows.map((row) => toRow(row, byId.get(row.id))),
    total,
    query.page,
    query.pageSize,
  );
}

export async function createStoreCustomer(data: StoreCustomerData) {
  return toRow(await prisma.storeCustomer.create({ data }));
}

export async function updateStoreCustomer(id: string, data: StoreCustomerData) {
  const { count } = await prisma.storeCustomer.updateMany({ where: { id }, data });
  if (count === 0) throw notFound(STORE_CUSTOMER_NOT_FOUND);
  return toRow(await prisma.storeCustomer.findUniqueOrThrow({ where: { id } }));
}

/** Apaga a ficha. As vendas continuam no relatório, com o nome que estava na venda. */
export async function deleteStoreCustomer(id: string) {
  const { count } = await prisma.storeCustomer.deleteMany({ where: { id } });
  if (count === 0) throw notFound(STORE_CUSTOMER_NOT_FOUND);
}

/**
 * Formulário de venda: busca a cliente entre as fichas da vendedora e as clientes
 * que se cadastraram no site (as fichas aparecem primeiro).
 */
export async function searchCustomerOptions(search?: string): Promise<CustomerOption[]> {
  const term = search?.trim();
  const digits = term?.replace(/\D/g, '') ?? '';
  const [store, site] = await Promise.all([
    prisma.storeCustomer.findMany({
      where: searchFilter(term),
      orderBy: [{ updatedAt: 'desc' }],
      take: 8,
      select: { id: true, name: true, phone: true, instagram: true, email: true },
    }),
    prisma.user.findMany({
      where: {
        role: 'CUSTOMER',
        deletedAt: null,
        ...(term && {
          OR: [
            { name: { contains: term, mode: 'insensitive' } },
            { email: { contains: term, mode: 'insensitive' } },
            ...(digits.length >= 4 ? [{ phone: { contains: digits } }] : []),
          ],
        }),
      },
      orderBy: [{ createdAt: 'desc' }],
      take: 8,
      select: { id: true, name: true, phone: true, email: true },
    }),
  ]);
  return [
    ...store.map((c): CustomerOption => ({
      kind: 'store',
      id: c.id,
      name: c.name,
      detail: c.phone ?? (c.instagram ? `@${c.instagram}` : c.email),
    })),
    ...site.map((u): CustomerOption => ({
      kind: 'site',
      id: u.id,
      name: u.name,
      detail: u.email,
    })),
  ];
}

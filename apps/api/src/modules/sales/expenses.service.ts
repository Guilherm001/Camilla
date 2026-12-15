import type { ExpenseData, ExpenseView, PeriodListQuery, PeriodPage } from '@loja/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { dayOf, dayRange, noonOf } from './days.js';

export const EXPENSE_NOT_FOUND = 'Despesa não encontrada';

type ExpenseRow = Prisma.ExpenseGetPayload<object>;

function toView(row: ExpenseRow): ExpenseView {
  return {
    id: row.id,
    description: row.description,
    category: row.category,
    amountCents: row.amountCents,
    spentOn: dayOf(row.spentAt),
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
  };
}

const toData = ({ spentOn, ...data }: ExpenseData) => ({ ...data, spentAt: noonOf(spentOn) });

export async function createExpense(data: ExpenseData) {
  return toView(await prisma.expense.create({ data: toData(data) }));
}

export async function updateExpense(id: string, data: ExpenseData) {
  const { count } = await prisma.expense.updateMany({ where: { id }, data: toData(data) });
  if (count === 0) throw notFound(EXPENSE_NOT_FOUND);
  return toView(await prisma.expense.findUniqueOrThrow({ where: { id } }));
}

export async function deleteExpense(id: string) {
  const { count } = await prisma.expense.deleteMany({ where: { id } });
  if (count === 0) throw notFound(EXPENSE_NOT_FOUND);
}

type ListQuery = Required<Pick<PeriodListQuery, 'page' | 'pageSize'>> &
  Pick<PeriodListQuery, 'from' | 'to'>;

export async function listExpenses(query: ListQuery): Promise<PeriodPage<ExpenseView>> {
  const where: Prisma.ExpenseWhereInput = { spentAt: dayRange(query.from, query.to) };
  const [total, sum, rows] = await prisma.$transaction([
    prisma.expense.count({ where }),
    prisma.expense.aggregate({ where, _sum: { amountCents: true } }),
    prisma.expense.findMany({
      where,
      orderBy: [{ spentAt: 'desc' }, { createdAt: 'desc' }],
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
    sumCents: sum._sum.amountCents ?? 0,
  };
}

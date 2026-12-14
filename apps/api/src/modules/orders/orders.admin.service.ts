import type {
  AdminOrderSummary,
  OrderDetail,
  Paginated,
  adminOrderListQuerySchema,
} from '@loja/shared';
import type { z } from 'zod';
import type { Prisma } from '../../generated/prisma/client.js';
import { notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { paginate } from '../products/products.service.js';
import {
  orderDetailSelect,
  orderSummarySelect,
  toOrderDetail,
  toOrderSummary,
} from './orders.dto.js';

type AdminOrderListQuery = z.output<typeof adminOrderListQuerySchema>;

const adminSummarySelect = {
  ...orderSummarySelect,
  customerName: true,
  customerEmail: true,
} satisfies Prisma.OrderSelect;

/**
 * Busca: "1001" ou "#1001" procura pelo número do pedido; qualquer texto procura
 * no nome e no e-mail gravados no pedido (a cópia feita na hora da compra).
 */
function searchFilter(search: string): Prisma.OrderWhereInput {
  const text: Prisma.OrderWhereInput[] = [
    { customerName: { contains: search, mode: 'insensitive' } },
    { customerEmail: { contains: search, mode: 'insensitive' } },
  ];
  const digits = /^#?(\d{1,9})$/.exec(search)?.[1];
  return { OR: digits ? [{ number: Number(digits) }, ...text] : text };
}

/** Todos os pedidos da loja, dos mais novos para os mais antigos. */
export async function listOrders(
  query: AdminOrderListQuery,
): Promise<Paginated<AdminOrderSummary>> {
  const where: Prisma.OrderWhereInput = {
    ...(query.status && { status: query.status }),
    ...(query.search && searchFilter(query.search)),
  };

  const [total, rows] = await prisma.$transaction([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      select: adminSummarySelect,
      orderBy: { number: 'desc' },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);

  const items = rows.map(({ customerName, customerEmail, ...row }) => ({
    ...toOrderSummary(row),
    customerName,
    customerEmail,
  }));
  return paginate(items, total, query.page, query.pageSize);
}

/** Detalhe de qualquer pedido (o CPF continua mascarado, como na lista de clientes). */
export async function getOrder(number: number): Promise<OrderDetail> {
  const order = await prisma.order.findUnique({ where: { number }, select: orderDetailSelect });
  if (!order) throw notFound('Pedido não encontrado');
  return toOrderDetail(order);
}

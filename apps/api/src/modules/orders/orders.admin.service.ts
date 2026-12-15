import type {
  AdminOrderSummary,
  OrderDetail,
  Paginated,
  UpdateOrderStatusData,
  adminOrderListQuerySchema,
} from '@loja/shared';
import { ORDER_STATUS_LABELS, canChangeOrderStatus } from '@loja/shared';
import type { z } from 'zod';
import type { Prisma } from '../../generated/prisma/client.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { expirePreference } from '../payments/mercado-pago.js';
import { paginate } from '../products/products.service.js';
import { cancelInTransaction } from './orders.cancel.js';
import { paymentDeadline } from './orders.service.js';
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
    ...(query.search && searchFilter(query.search)),
    AND: [
      query.status ? { status: query.status } : {},
      // "Frete a definir": motoboy esperando o valor (pedido cancelado não conta)
      query.shippingPending ? { shippingPending: true, status: 'AWAITING_PAYMENT' } : {},
    ],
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

export const ORDER_CHANGED = 'O pedido mudou enquanto você editava. Recarregue a página.';

/**
 * O admin muda a situação de um pedido (ex.: pago -> em preparação -> enviado).
 * Só aceita as mudanças de ORDER_TRANSITIONS; cada mudança fica no histórico com
 * quem fez. Cancelar devolve as peças ao estoque.
 */
export async function updateOrderStatus(
  adminId: string,
  number: number,
  { status, note, trackingCode }: UpdateOrderStatusData,
): Promise<OrderDetail> {
  const order = await prisma.order.findUnique({
    where: { number },
    select: { id: true, status: true, paymentPreferenceId: true, shippingPending: true },
  });
  if (!order) throw notFound('Pedido não encontrado');

  const from = order.status;
  if (from === status) throw conflict(`O pedido já está como "${ORDER_STATUS_LABELS[status]}".`);
  if (status === 'PAID' && order.shippingPending) {
    throw conflict('Informe o valor do frete por motoboy antes de marcar o pedido como pago.');
  }
  if (!canChangeOrderStatus(from, status)) {
    throw conflict(
      `Não dá para mudar de "${ORDER_STATUS_LABELS[from]}" para "${ORDER_STATUS_LABELS[status]}".`,
    );
  }
  if (status === 'SHIPPED' && !trackingCode) {
    throw badRequest('Informe o código de rastreio', {
      trackingCode: ['Informe o código de rastreio'],
    });
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    if (status === 'CANCELED') {
      const done = await cancelInTransaction(tx, order.id, {
        from,
        note: note ?? 'Cancelado pela loja.',
        actorId: adminId,
      });
      if (!done) throw conflict(ORDER_CHANGED);
      return;
    }

    // "status: from" no WHERE: se outra pessoa (ou o webhook) mudou o pedido
    // depois que a página foi aberta, nada é alterado
    const { count } = await tx.order.updateMany({
      where: { id: order.id, status: from },
      data: {
        status,
        ...(status === 'PAID' && { paidAt: now }),
        ...(status === 'SHIPPED' && { shippedAt: now, trackingCode }),
        ...(status === 'DELIVERED' && { deliveredAt: now }),
      },
    });
    if (count === 0) throw conflict(ORDER_CHANGED);

    await tx.orderEvent.create({
      data: { orderId: order.id, status, note: note ?? null, actorId: adminId },
    });
  });

  // Pago ou cancelado: o link de pagamento deixa de valer (melhor esforço)
  if ((status === 'PAID' || status === 'CANCELED') && order.paymentPreferenceId) {
    await expirePreference(order.paymentPreferenceId);
  }

  return getOrder(number);
}

export const SHIPPING_ALREADY_SET = 'O valor do frete deste pedido já foi informado.';

/**
 * O admin informa o valor do frete por motoboy/Uber. O total do pedido é
 * atualizado e, a partir de agora, corre o prazo para a cliente pagar.
 */
export async function setOrderShipping(
  adminId: string,
  number: number,
  shippingCents: number,
): Promise<OrderDetail> {
  const order = await prisma.order.findUnique({
    where: { number },
    select: {
      id: true,
      status: true,
      shippingPending: true,
      subtotalCents: true,
      discountCents: true,
    },
  });
  if (!order) throw notFound('Pedido não encontrado');
  if (!order.shippingPending) throw conflict(SHIPPING_ALREADY_SET);
  if (order.status !== 'AWAITING_PAYMENT') {
    throw conflict('Só dá para informar o frete de um pedido aguardando pagamento.');
  }

  await prisma.$transaction(async (tx) => {
    // "shippingPending: true" no WHERE: dois cliques (ou duas abas) não valem duas vezes
    const { count } = await tx.order.updateMany({
      where: { id: order.id, shippingPending: true, status: 'AWAITING_PAYMENT' },
      data: {
        shippingCents,
        totalCents: order.subtotalCents - order.discountCents + shippingCents,
        shippingPending: false,
        expiresAt: paymentDeadline(),
      },
    });
    if (count === 0) throw conflict(ORDER_CHANGED);

    const value =
      shippingCents === 0
        ? 'grátis'
        : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
            shippingCents / 100,
          );
    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        status: 'AWAITING_PAYMENT',
        note: `Frete por motoboy: ${value}. O pedido já pode ser pago.`,
        actorId: adminId,
      },
    });
  });

  return getOrder(number);
}

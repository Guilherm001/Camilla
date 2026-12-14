import type { OrderDetail } from '@loja/shared';
import type { OrderStatus, Prisma } from '../../generated/prisma/client.js';
import { conflict, notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { expirePreference } from '../payments/mercado-pago.js';
import { orderDetailSelect, toOrderDetail } from './orders.dto.js';

/**
 * Pedido com pagamento ainda "em análise" (ex.: cartão sendo avaliado) não é
 * cancelado no fim do prazo: espera mais um pouco, porque ainda pode ser aprovado.
 * Passado este tempo extra, é cancelado de qualquer jeito.
 */
export const PENDING_PAYMENT_GRACE_HOURS = 48;

const EXPIRED_NOTE = 'Cancelado automaticamente: o prazo para pagamento terminou.';

const PAYMENT_IN_REVIEW =
  'Há um pagamento em análise para este pedido. Aguarde a resposta do Mercado Pago.';

type CancelOptions = {
  /** A situação em que o pedido precisa estar para ser cancelado */
  from: OrderStatus;
  /** Observação no histórico (a cliente vê) */
  note: string;
  /** Quem cancelou (admin); null = o sistema ou a própria cliente */
  actorId?: string | null;
};

/**
 * Cancela um pedido, devolve as peças ao estoque e registra no histórico.
 * Devolve false se o pedido não estava mais na situação esperada (`from`).
 *
 * O "status = from" no WHERE é o que impede devolver o estoque duas vezes: se
 * dois cancelamentos (ou um cancelamento e um pagamento) chegam juntos, o banco
 * faz um esperar o outro, e o segundo não encontra mais o pedido naquela situação.
 */
export async function cancelInTransaction(
  tx: Prisma.TransactionClient,
  orderId: string,
  { from, note, actorId = null }: CancelOptions,
) {
  const { count } = await tx.order.updateMany({
    where: { id: orderId, status: from },
    data: { status: 'CANCELED', canceledAt: new Date() },
  });
  if (count === 0) return false;

  const items = await tx.orderItem.findMany({
    where: { orderId, variantId: { not: null } },
    select: { variantId: true, quantity: true },
    orderBy: { variantId: 'asc' }, // mesma ordem do checkout: evita travamento (deadlock)
  });
  for (const item of items) {
    // A variação pode ter sido removida pelo admin (variantId vira null e não entra aqui)
    await tx.productVariant.update({
      where: { id: item.variantId! },
      data: { stock: { increment: item.quantity } },
    });
  }
  await tx.orderEvent.create({ data: { orderId, status: 'CANCELED', note, actorId } });
  return true;
}

/**
 * Cancela os pedidos cujo prazo para pagar terminou. Roda de tempos em tempos
 * (ver server.ts). Pode rodar em paralelo sem problema: cada pedido é cancelado uma vez só.
 */
export async function cancelExpiredOrders(now = new Date()) {
  const graceLimit = new Date(now.getTime() - PENDING_PAYMENT_GRACE_HOURS * 60 * 60 * 1000);
  let canceled = 0;

  // Em lotes, para não carregar milhares de pedidos de uma vez
  for (;;) {
    const expired = await prisma.order.findMany({
      where: {
        status: 'AWAITING_PAYMENT',
        expiresAt: { lt: now },
        OR: [{ payments: { none: { status: 'PENDING' } } }, { expiresAt: { lt: graceLimit } }],
      },
      select: { id: true },
      orderBy: { expiresAt: 'asc' },
      take: 50,
    });
    if (expired.length === 0) break;

    for (const { id } of expired) {
      if (
        await prisma.$transaction((tx) =>
          cancelInTransaction(tx, id, { from: 'AWAITING_PAYMENT', note: EXPIRED_NOTE }),
        )
      )
        canceled++;
    }
    if (expired.length < 50) break;
  }
  return canceled;
}

/** A própria cliente cancela um pedido que ainda não pagou. */
export async function cancelMyOrder(userId: string, number: number): Promise<OrderDetail> {
  const order = await prisma.order.findFirst({
    where: { number, userId },
    select: {
      id: true,
      status: true,
      paymentPreferenceId: true,
      payments: { where: { status: 'PENDING' }, select: { id: true }, take: 1 },
    },
  });
  if (!order) throw notFound('Pedido não encontrado');
  if (order.status !== 'AWAITING_PAYMENT') {
    throw conflict('Só é possível cancelar pedidos que ainda aguardam pagamento.');
  }
  if (order.payments.length > 0) throw conflict(PAYMENT_IN_REVIEW);

  const changed = await prisma.$transaction((tx) =>
    cancelInTransaction(tx, order.id, {
      from: 'AWAITING_PAYMENT',
      note: 'Cancelado pela cliente.',
    }),
  );
  if (!changed) {
    throw conflict('Só é possível cancelar pedidos que ainda aguardam pagamento.');
  }

  // Desliga o link de pagamento, para ninguém pagar um pedido cancelado.
  // Se falhar, tudo bem: o link venceria no fim do prazo de qualquer forma.
  if (order.paymentPreferenceId) await expirePreference(order.paymentPreferenceId);

  return toOrderDetail(
    await prisma.order.findUniqueOrThrow({ where: { id: order.id }, select: orderDetailSelect }),
  );
}

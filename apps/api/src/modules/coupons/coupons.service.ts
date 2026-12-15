import type { AdminCoupon, CouponCheckInput, CouponCheckResult, CouponData } from '@loja/shared';
import { Prisma } from '../../generated/prisma/client.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { CART_CHANGED } from '../orders/orders.service.js';
import { priceCart } from '../cart/cart.service.js';
import {
  COUPON_INVALID,
  describeCoupon,
  endOfDay,
  evaluateCoupon,
  startOfDay,
  toDay,
} from './coupons.rules.js';

type Db = Prisma.TransactionClient | typeof prisma;

const CODE_IN_USE = 'Já existe um cupom com este código';
const NOT_FOUND = 'Cupom não encontrado';

// ----- Admin -----

const countUses = (couponId: string, db: Db = prisma, userId?: string) =>
  db.order.count({ where: { couponId, status: { not: 'CANCELED' }, ...(userId && { userId }) } });

type CouponRow = Prisma.CouponGetPayload<object>;

async function toAdminCoupon(row: CouponRow): Promise<AdminCoupon> {
  return {
    id: row.id,
    code: row.code,
    note: row.note,
    type: row.type,
    value: row.value,
    minSubtotalCents: row.minSubtotalCents,
    startsOn: toDay(row.startsAt),
    endsOn: toDay(row.endsAt),
    maxUses: row.maxUses,
    onePerCustomer: row.onePerCustomer,
    isActive: row.isActive,
    usedCount: await countUses(row.id),
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listAdminCoupons(): Promise<AdminCoupon[]> {
  const rows = await prisma.coupon.findMany({
    orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
  });
  return Promise.all(rows.map(toAdminCoupon));
}

const couponFields = (data: CouponData) => ({
  code: data.code,
  note: data.note,
  type: data.type,
  value: data.value,
  minSubtotalCents: data.minSubtotalCents,
  startsAt: startOfDay(data.startsOn),
  endsAt: endOfDay(data.endsOn),
  maxUses: data.maxUses,
  onePerCustomer: data.onePerCustomer,
  isActive: data.isActive,
});

function handleUniqueCode(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw conflict(CODE_IN_USE, { code: [CODE_IN_USE] });
  }
  throw error;
}

export async function createCoupon(data: CouponData) {
  try {
    return await toAdminCoupon(await prisma.coupon.create({ data: couponFields(data) }));
  } catch (error) {
    handleUniqueCode(error);
  }
}

export async function updateCoupon(id: string, data: CouponData) {
  const existing = await prisma.coupon.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw notFound(NOT_FOUND);
  try {
    return await toAdminCoupon(
      await prisma.coupon.update({ where: { id }, data: couponFields(data) }),
    );
  } catch (error) {
    handleUniqueCode(error);
  }
}

/** Cupom já usado não é excluído (o histórico de vendas fica certo): desative-o. */
export async function deleteCoupon(id: string) {
  const existing = await prisma.coupon.findUnique({
    where: { id },
    select: { _count: { select: { orders: true } } },
  });
  if (!existing) throw notFound(NOT_FOUND);
  if (existing._count.orders > 0) {
    throw conflict('Este cupom já foi usado em pedidos. Desative-o em vez de excluir.');
  }
  await prisma.coupon.delete({ where: { id } });
}

// ----- Cliente -----

/**
 * Confere o cupom para a sacola da cliente. Usado na tela (para mostrar o desconto)
 * e ao criar o pedido (dentro da transação, com o cupom travado).
 * Lança erro 400 com a mensagem para a cliente quando não vale.
 */
export async function applyCoupon(
  db: Db,
  userId: string,
  code: string,
  subtotalCents: number,
  { lock = false } = {},
) {
  const coupon = await db.coupon.findUnique({ where: { code } });
  if (coupon && lock) {
    // Trava o cupom até o fim da transação: dois pedidos ao mesmo tempo não passam
    // juntos do limite de usos (o segundo espera o primeiro terminar e conta de novo).
    await db.$queryRaw`SELECT id FROM "Coupon" WHERE id = ${coupon.id} FOR UPDATE`;
  }
  const [total, byCustomer] = coupon
    ? await Promise.all([countUses(coupon.id, db), countUses(coupon.id, db, userId)])
    : [0, 0];

  const result = evaluateCoupon(coupon, { subtotalCents, usage: { total, byCustomer } });
  if (!result.ok) throw badRequest(result.message, { couponCode: [result.message] });
  return {
    coupon: coupon!,
    discountCents: result.discountCents,
    description: describeCoupon(coupon!.type, coupon!.value),
  };
}

export async function checkCoupon(
  userId: string,
  { code, items }: CouponCheckInput,
): Promise<CouponCheckResult> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) throw badRequest(COUPON_INVALID, { couponCode: [COUPON_INVALID] });
  const cart = await priceCart(items);
  if (cart.hasIssues) throw conflict(CART_CHANGED);
  const { coupon, discountCents, description } = await applyCoupon(
    prisma,
    userId,
    normalized,
    cart.subtotalCents,
  );
  return { code: coupon.code, discountCents, description };
}

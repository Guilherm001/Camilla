import { MIN_PRODUCTS_AFTER_DISCOUNT_CENTS, type CouponType } from '@loja/shared';

// Regras do cupom, sem banco de dados (fáceis de testar).

export type CouponRules = {
  type: CouponType;
  value: number;
  minSubtotalCents: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
  maxUses: number | null;
  onePerCustomer: boolean;
  isActive: boolean;
};

export type CouponUsage = {
  /** Pedidos (não cancelados) que já usaram o cupom */
  total: number;
  /** Desses, quantos são desta cliente */
  byCustomer: number;
};

export const COUPON_INVALID = 'Cupom inválido';

const money = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

/**
 * Quanto o cupom desconta das peças. Arredonda para baixo (a loja nunca dá um
 * centavo a mais) e deixa as peças custando pelo menos R$ 1,00.
 */
export function discountFor(type: CouponType, value: number, subtotalCents: number) {
  const raw = type === 'PERCENT' ? Math.floor((subtotalCents * value) / 100) : value;
  return Math.max(0, Math.min(raw, subtotalCents - MIN_PRODUCTS_AFTER_DISCOUNT_CENTS));
}

export function describeCoupon(type: CouponType, value: number) {
  return type === 'PERCENT'
    ? `${value}% de desconto nas peças`
    : `${money(value)} de desconto nas peças`;
}

/**
 * Confere se o cupom vale para esta compra. Devolve o desconto ou o motivo da recusa
 * (a mensagem que a cliente vê).
 */
export function evaluateCoupon(
  coupon: CouponRules | null,
  {
    subtotalCents,
    usage,
    now = new Date(),
  }: { subtotalCents: number; usage: CouponUsage; now?: Date },
): { ok: true; discountCents: number } | { ok: false; message: string } {
  if (!coupon || !coupon.isActive) return { ok: false, message: COUPON_INVALID };
  if (coupon.startsAt && now < coupon.startsAt) {
    return { ok: false, message: 'Este cupom ainda não começou a valer' };
  }
  if (coupon.endsAt && now > coupon.endsAt) return { ok: false, message: 'Este cupom expirou' };
  if (coupon.maxUses !== null && usage.total >= coupon.maxUses) {
    return { ok: false, message: 'Este cupom já esgotou' };
  }
  if (coupon.onePerCustomer && usage.byCustomer > 0) {
    return { ok: false, message: 'Você já usou este cupom' };
  }
  if (coupon.minSubtotalCents !== null && subtotalCents < coupon.minSubtotalCents) {
    return {
      ok: false,
      message: `Este cupom vale para compras a partir de ${money(coupon.minSubtotalCents)} em peças`,
    };
  }
  const discountCents = discountFor(coupon.type, coupon.value, subtotalCents);
  if (discountCents <= 0) return { ok: false, message: 'Este cupom não vale para esta compra' };
  return { ok: true, discountCents };
}

// ----- Datas: o painel usa dias (AAAA-MM-DD), no horário de Brasília -----
// (O Brasil não tem mais horário de verão: -03:00 o ano todo.)

/** "2026-12-01" -> 01/12/2026 00:00 em Brasília */
export const startOfDay = (day: string | null) => (day ? new Date(`${day}T00:00:00-03:00`) : null);

/** "2026-12-25" -> 25/12/2026 23:59:59.999 em Brasília (o último dia vale inteiro) */
export const endOfDay = (day: string | null) =>
  day ? new Date(`${day}T23:59:59.999-03:00`) : null;

/** Data -> "AAAA-MM-DD" no horário de Brasília */
export const toDay = (date: Date | null) =>
  date ? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(date) : null;

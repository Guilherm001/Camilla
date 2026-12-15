import type { AdminCoupon, CouponInput, CouponType } from '@loja/shared';
import { centsToInput, formatMoney, parseMoney } from '../../../lib/money';

// O formulário trabalha com texto (o que a pessoa digita); a API, com números.

export type CouponFormValues = {
  code: string;
  note: string;
  type: CouponType;
  value: string;
  minSubtotal: string;
  startsOn: string;
  endsOn: string;
  maxUses: string;
  onePerCustomer: boolean;
  isActive: boolean;
};

export function toCouponForm(coupon?: AdminCoupon): CouponFormValues {
  if (!coupon) {
    return {
      code: '',
      note: '',
      type: 'PERCENT',
      value: '',
      minSubtotal: '',
      startsOn: '',
      endsOn: '',
      maxUses: '',
      onePerCustomer: true,
      isActive: true,
    };
  }
  return {
    code: coupon.code,
    note: coupon.note ?? '',
    type: coupon.type,
    value: coupon.type === 'PERCENT' ? String(coupon.value) : centsToInput(coupon.value),
    minSubtotal: centsToInput(coupon.minSubtotalCents),
    startsOn: coupon.startsOn ?? '',
    endsOn: coupon.endsOn ?? '',
    maxUses: coupon.maxUses === null ? '' : String(coupon.maxUses),
    onePerCustomer: coupon.onePerCustomer,
    isActive: coupon.isActive,
  };
}

/** Texto -> número; campo inválido vira NaN para a API (ou o schema) apontar o erro. */
const wholeNumber = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : NaN);

export function toCouponInput(values: CouponFormValues): CouponInput {
  const value =
    values.type === 'PERCENT'
      ? wholeNumber(values.value.replace('%', ''))
      : (parseMoney(values.value) ?? NaN);
  return {
    code: values.code,
    note: values.note || null,
    type: values.type,
    value,
    minSubtotalCents: values.minSubtotal.trim() ? (parseMoney(values.minSubtotal) ?? NaN) : null,
    startsOn: values.startsOn || null,
    endsOn: values.endsOn || null,
    maxUses: values.maxUses.trim() ? wholeNumber(values.maxUses) : null,
    onePerCustomer: values.onePerCustomer,
    isActive: values.isActive,
  };
}

/** Nome do campo na API -> nome no formulário */
export const couponFieldMap: Record<string, keyof CouponFormValues> = {
  code: 'code',
  note: 'note',
  type: 'type',
  value: 'value',
  minSubtotalCents: 'minSubtotal',
  startsOn: 'startsOn',
  endsOn: 'endsOn',
  maxUses: 'maxUses',
};

/** "2026-12-25" -> "25/12/2026" */
export const formatDay = (day: string) => day.split('-').reverse().join('/');

/** Hoje em Brasília, "AAAA-MM-DD" (para comparar com as datas do cupom). */
export const todayInBrazil = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now);

export type CouponStatus = { label: string; tone: 'green' | 'gray' | 'amber' };

/** Situação do cupom agora: é o que a loja quer saber de relance. */
export function couponStatus(coupon: AdminCoupon, today = todayInBrazil()): CouponStatus {
  if (!coupon.isActive) return { label: 'Desativado', tone: 'gray' };
  if (coupon.endsOn && today > coupon.endsOn) return { label: 'Expirado', tone: 'gray' };
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    return { label: 'Esgotado', tone: 'gray' };
  }
  if (coupon.startsOn && today < coupon.startsOn) {
    return { label: `Começa em ${formatDay(coupon.startsOn)}`, tone: 'amber' };
  }
  return { label: 'Valendo', tone: 'green' };
}

/** Resumo em uma linha: "10% · compra mínima R$ 100,00 · até 25/12/2026 · 1 por cliente" */
export function couponSummary(coupon: AdminCoupon) {
  const parts = [
    coupon.type === 'PERCENT'
      ? `${coupon.value}% de desconto`
      : `${formatMoney(coupon.value)} de desconto`,
  ];
  if (coupon.minSubtotalCents) parts.push(`compra mínima ${formatMoney(coupon.minSubtotalCents)}`);
  if (coupon.startsOn && coupon.endsOn) {
    parts.push(`de ${formatDay(coupon.startsOn)} a ${formatDay(coupon.endsOn)}`);
  } else if (coupon.endsOn) parts.push(`até ${formatDay(coupon.endsOn)}`);
  else if (coupon.startsOn) parts.push(`a partir de ${formatDay(coupon.startsOn)}`);
  if (coupon.onePerCustomer) parts.push('1 vez por cliente');
  return parts.join(' · ');
}

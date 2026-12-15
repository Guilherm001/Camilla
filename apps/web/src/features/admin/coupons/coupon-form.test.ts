import { describe, expect, it } from 'vitest';
import type { AdminCoupon } from '@loja/shared';
import { couponStatus, couponSummary, toCouponForm, toCouponInput } from './coupon-form';

const coupon = (data: Partial<AdminCoupon> = {}): AdminCoupon => ({
  id: 'c1',
  code: 'NATAL10',
  note: null,
  type: 'PERCENT',
  value: 10,
  minSubtotalCents: null,
  startsOn: null,
  endsOn: null,
  maxUses: null,
  onePerCustomer: true,
  isActive: true,
  usedCount: 0,
  createdAt: '2026-12-01T00:00:00.000Z',
  ...data,
});

describe('formulário de cupom', () => {
  it('converte o que foi digitado para a API', () => {
    const form = {
      ...toCouponForm(),
      code: 'mae15',
      type: 'FIXED' as const,
      value: '15,00',
      minSubtotal: '100',
      endsOn: '2027-05-10',
      maxUses: '50',
    };
    expect(toCouponInput(form)).toEqual({
      code: 'mae15',
      note: null,
      type: 'FIXED',
      value: 1500,
      minSubtotalCents: 10000,
      startsOn: null,
      endsOn: '2027-05-10',
      maxUses: 50,
      onePerCustomer: true,
      isActive: true,
    });
    expect(toCouponInput({ ...form, type: 'PERCENT', value: '10%' }).value).toBe(10);
    expect(toCouponInput({ ...form, value: 'abc' }).value).toBeNaN();
  });

  it('ida e volta mantém os valores', () => {
    const c = coupon({ type: 'FIXED', value: 1990, minSubtotalCents: 5000, maxUses: 3 });
    const { usedCount: _u, id: _i, createdAt: _c, ...input } = c;
    expect(toCouponInput(toCouponForm(c))).toEqual(input);
  });

  it('situação e resumo', () => {
    const today = '2026-12-15';
    expect(couponStatus(coupon(), today)).toEqual({ label: 'Valendo', tone: 'green' });
    expect(couponStatus(coupon({ isActive: false }), today).label).toBe('Desativado');
    expect(couponStatus(coupon({ endsOn: '2026-12-14' }), today).label).toBe('Expirado');
    expect(couponStatus(coupon({ endsOn: '2026-12-15' }), today).label).toBe('Valendo');
    expect(couponStatus(coupon({ maxUses: 2, usedCount: 2 }), today).label).toBe('Esgotado');
    expect(couponStatus(coupon({ startsOn: '2026-12-20' }), today).label).toBe(
      'Começa em 20/12/2026',
    );
    expect(couponSummary(coupon({ minSubtotalCents: 10000, endsOn: '2026-12-25' }))).toBe(
      '10% de desconto · compra mínima R$\u00a0100,00 · até 25/12/2026 · 1 vez por cliente',
    );
  });
});

import { describe, expect, it } from 'vitest';
import { orderActionsFor } from './order-actions';

const targets = (status: Parameters<typeof orderActionsFor>[0]) =>
  orderActionsFor(status).map((a) => a.to);

describe('orderActionsFor', () => {
  it('mostra só as mudanças permitidas, com cancelar por último', () => {
    expect(targets('AWAITING_PAYMENT')).toEqual(['PAID', 'CANCELED']);
    expect(targets('PAID')).toEqual(['PREPARING', 'CANCELED']);
    expect(targets('PREPARING')).toEqual(['SHIPPED', 'CANCELED']);
    expect(targets('SHIPPED')).toEqual(['DELIVERED']);
    expect(targets('DELIVERED')).toEqual([]);
    expect(targets('CANCELED')).toEqual([]);
  });

  it('enviar pede o código de rastreio', () => {
    expect(orderActionsFor('PREPARING').find((a) => a.to === 'SHIPPED')?.needsTracking).toBe(true);
  });

  it('cancelar pedido já pago lembra de devolver o dinheiro', () => {
    const cancelOf = (status: 'AWAITING_PAYMENT' | 'PAID' | 'PREPARING') =>
      orderActionsFor(status).find((a) => a.to === 'CANCELED')!;

    expect(cancelOf('AWAITING_PAYMENT').description).not.toMatch(/devolver o dinheiro/);
    expect(cancelOf('PAID').description).toMatch(/devolver o dinheiro/);
    expect(cancelOf('PREPARING').description).toMatch(/devolver o dinheiro/);
    expect(cancelOf('PAID').danger).toBe(true);
  });

  it('motoboy sem valor: não deixa marcar como pago, mas deixa cancelar', () => {
    const pending = orderActionsFor('AWAITING_PAYMENT', { shippingPending: true });
    expect(pending.map((a) => a.to)).toEqual(['CANCELED']);
  });
});

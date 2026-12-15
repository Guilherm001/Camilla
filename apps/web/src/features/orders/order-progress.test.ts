import { describe, expect, it } from 'vitest';
import { addBusinessDays, deliveryForecast, orderProgress, trackingUrl } from './order-progress';

// 15/12/2026 é uma terça-feira (meio-dia, para o fuso não mudar o dia)
const TUESDAY = '2026-12-15T15:00:00.000Z';

const base = {
  status: 'AWAITING_PAYMENT' as const,
  createdAt: TUESDAY,
  paidAt: null,
  shippedAt: null,
  deliveredAt: null,
  events: [],
};

describe('orderProgress', () => {
  it('pedido novo: a primeira etapa é a atual e o resto ainda vai acontecer', () => {
    const steps = orderProgress(base)!;
    expect(steps.map((s) => s.label)).toEqual([
      'Pedido feito',
      'Pago',
      'Em preparação',
      'Enviado',
      'Entregue',
    ]);
    expect(steps.map((s) => s.state)).toEqual(['current', 'todo', 'todo', 'todo', 'todo']);
    expect(steps[0]!.date).toBe(TUESDAY);
    expect(steps[1]!.date).toBeNull();
  });

  it('em preparação: as anteriores ficam feitas, com a data do histórico', () => {
    const steps = orderProgress({
      ...base,
      status: 'PREPARING',
      paidAt: '2026-12-15T16:00:00.000Z',
      events: [
        { id: '1', status: 'PAID', note: null, createdAt: '2026-12-15T16:00:00.000Z' },
        { id: '2', status: 'PREPARING', note: null, createdAt: '2026-12-16T12:00:00.000Z' },
      ],
    })!;
    expect(steps.map((s) => s.state)).toEqual(['done', 'done', 'current', 'todo', 'todo']);
    expect(steps[1]!.date).toBe('2026-12-15T16:00:00.000Z');
    expect(steps[2]!.date).toBe('2026-12-16T12:00:00.000Z');
    expect(steps[3]!.date).toBeNull();
  });

  it('entregue: todas as etapas ficam concluídas', () => {
    const steps = orderProgress({ ...base, status: 'DELIVERED' })!;
    expect(steps.map((s) => s.state)).toEqual(['done', 'done', 'done', 'done', 'done']);
  });

  it('cancelado não tem barra de progresso', () => {
    expect(orderProgress({ ...base, status: 'CANCELED' })).toBeNull();
  });
});

describe('addBusinessDays', () => {
  it('pula o fim de semana', () => {
    // terça + 5 dias úteis = terça seguinte
    expect(addBusinessDays(new Date(TUESDAY), 5).getDate()).toBe(22);
    // sexta + 1 dia útil = segunda
    expect(addBusinessDays(new Date('2026-12-18T15:00:00.000Z'), 1).getDate()).toBe(21);
  });
});

describe('deliveryForecast', () => {
  const shipped = { status: 'SHIPPED' as const, shippedAt: TUESDAY };

  it('mostra o intervalo pelo prazo do frete', () => {
    expect(deliveryForecast({ ...shipped, shippingDays: { min: 2, max: 5 } })).toBe(
      'entre 17/12 e 22/12',
    );
  });

  it('prazo fixo vira "até"', () => {
    expect(deliveryForecast({ ...shipped, shippingDays: { min: 3, max: 3 } })).toBe('até 18/12');
  });

  it('sem prazo (motoboy) ou fora do caminho não tem previsão', () => {
    expect(deliveryForecast({ ...shipped, shippingDays: null })).toBeNull();
    expect(
      deliveryForecast({ ...shipped, status: 'DELIVERED', shippingDays: { min: 2, max: 5 } }),
    ).toBeNull();
  });
});

describe('trackingUrl', () => {
  it('monta o link do rastreio sem espaços', () => {
    expect(trackingUrl(' AA123456789BR ')).toBe(
      'https://www.melhorrastreio.com.br/rastreio/AA123456789BR',
    );
  });
});

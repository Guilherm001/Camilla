import { describe, expect, it } from 'vitest';
import {
  catalogLine,
  freeLine,
  parseQuantity,
  purchaseTotal,
  saleTotals,
  toPurchaseInput,
  toSaleInput,
  type SaleFormValues,
} from './sale-form';

const anel = (over: object = {}) => ({
  ...catalogLine({
    variantId: '11111111-1111-4111-8111-111111111111',
    name: 'Anel Folhas',
    variantLabel: 'Dourado',
    stock: 5,
    priceCents: 4990,
  }),
  ...over,
});

const base = (over: Partial<SaleFormValues> = {}): SaleFormValues => ({
  customer: null,
  channel: 'INSTAGRAM',
  paymentMethod: 'PIX',
  soldOn: '2026-12-15',
  lines: [anel()],
  discount: '',
  shipping: '',
  notes: '',
  ...over,
});

describe('formulário de venda', () => {
  it('a peça do catálogo já vem com o preço da loja', () => {
    expect(anel()).toMatchObject({ quantity: '1', price: '49,90' });
    expect(parseQuantity('3')).toBe(3);
    expect(parseQuantity('0')).toBeNull();
    expect(parseQuantity('1,5')).toBeNull();
  });

  it('calcula o total enquanto preenche', () => {
    const values = base({
      lines: [anel({ quantity: '2' }), { ...freeLine(), name: 'Kit', price: '10' }],
      discount: '9,80',
      shipping: '8',
    });
    expect(saleTotals(values)).toEqual({
      subtotalCents: 9980 + 1000,
      discountCents: 980,
      shippingCents: 800,
      totalCents: 10980 - 980 + 800,
    });
  });

  it('monta o que a API espera', () => {
    const free = { ...freeLine(), name: '  Kit presente ', price: '15,00' };
    const result = toSaleInput(
      base({
        customer: { kind: 'store', id: 'c1', name: 'Joana', detail: null },
        lines: [anel({ quantity: '2', price: '45' }), free],
        discount: '5',
        notes: '  entregar sábado ',
      }),
    );
    expect(result).toEqual({
      input: {
        customer: { kind: 'store', id: 'c1' },
        channel: 'INSTAGRAM',
        paymentMethod: 'PIX',
        soldOn: '2026-12-15',
        items: [
          {
            variantId: '11111111-1111-4111-8111-111111111111',
            name: null,
            quantity: 2,
            unitPriceCents: 4500,
          },
          { variantId: null, name: 'Kit presente', quantity: 1, unitPriceCents: 1500 },
        ],
        discountCents: 500,
        shippingCents: 0,
        notes: 'entregar sábado',
      },
    });
  });

  it('aponta os erros de cada campo e de cada linha', () => {
    const free = freeLine();
    const result = toSaleInput(
      base({
        channel: '',
        paymentMethod: '',
        lines: [anel({ quantity: '0', price: 'abc' }), free],
        discount: '1000',
      }),
    );
    expect('errors' in result && result.errors).toMatchObject({
      general: 'Confira os campos destacados.',
      fields: { channel: expect.any(String), paymentMethod: expect.any(String) },
      lines: {
        [free.key]: { name: 'Escreva o nome do item', price: 'Informe o preço' },
      },
    });
    const empty = toSaleInput(base({ lines: [] }));
    expect('errors' in empty && empty.errors.fields.lines).toBe('Adicione pelo menos uma peça');
    const bigDiscount = toSaleInput(base({ discount: '60' }));
    expect('errors' in bigDiscount && bigDiscount.errors.fields.discount).toMatch(/desconto/);
  });
});

describe('formulário de compra', () => {
  it('soma custos + frete e monta o que a API espera', () => {
    const values = {
      supplier: ' Atacado ',
      purchasedOn: '2026-12-10',
      lines: [anel({ quantity: '10', price: '12' })],
      extra: '15',
      notes: '',
    };
    expect(purchaseTotal(values)).toBe(12000 + 1500);
    expect(toPurchaseInput(values)).toEqual({
      input: {
        supplier: 'Atacado',
        purchasedOn: '2026-12-10',
        items: [
          { variantId: '11111111-1111-4111-8111-111111111111', quantity: 10, unitCostCents: 1200 },
        ],
        extraCents: 1500,
        notes: null,
      },
    });
    const bad = toPurchaseInput({ ...values, lines: [anel({ price: '' })], extra: 'x' });
    expect('errors' in bad && bad.errors.fields.extra).toBe('Valor inválido');
  });
});

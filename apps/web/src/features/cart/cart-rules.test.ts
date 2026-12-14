import { describe, expect, it } from 'vitest';
import { addItem, countUnits, parseStoredCart, removeItem, setQuantity } from './cart-rules';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

describe('addItem', () => {
  it('adiciona e soma quando a variação já está na sacola', () => {
    const first = addItem([], A);
    expect(first).toEqual({ ok: true, items: [{ variantId: A, quantity: 1 }] });
    const second = addItem(first.ok ? first.items : [], A, 2);
    expect(second).toEqual({ ok: true, items: [{ variantId: A, quantity: 3 }] });
  });

  it('não passa de 10 unidades por item', () => {
    expect(addItem([{ variantId: A, quantity: 9 }], A, 5)).toEqual({
      ok: true,
      items: [{ variantId: A, quantity: 10 }],
    });
    expect(addItem([{ variantId: A, quantity: 10 }], A)).toEqual({
      ok: false,
      reason: 'max-quantity',
    });
  });

  it('não passa de 30 produtos diferentes', () => {
    const full = Array.from({ length: 30 }, (_, i) => ({
      variantId: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      quantity: 1,
    }));
    expect(addItem(full, A)).toEqual({ ok: false, reason: 'cart-full' });
  });
});

describe('setQuantity / removeItem / countUnits', () => {
  const items = [
    { variantId: A, quantity: 2 },
    { variantId: B, quantity: 1 },
  ];

  it('mantém a quantidade entre 1 e 10', () => {
    expect(setQuantity(items, A, 0)[0]!.quantity).toBe(1);
    expect(setQuantity(items, A, 99)[0]!.quantity).toBe(10);
    expect(setQuantity(items, A, 4)).toEqual([
      { variantId: A, quantity: 4 },
      { variantId: B, quantity: 1 },
    ]);
  });

  it('remove e conta as unidades', () => {
    expect(removeItem(items, A)).toEqual([{ variantId: B, quantity: 1 }]);
    expect(countUnits(items)).toBe(3);
  });
});

describe('parseStoredCart', () => {
  it('lê a sacola salva', () => {
    expect(parseStoredCart(JSON.stringify([{ variantId: A, quantity: 2 }]))).toEqual([
      { variantId: A, quantity: 2 },
    ]);
  });

  it('descarta lixo em vez de quebrar a página', () => {
    expect(parseStoredCart(null)).toEqual([]);
    expect(parseStoredCart('{não é json')).toEqual([]);
    expect(parseStoredCart('{"a":1}')).toEqual([]);
    const messy = [
      { variantId: A, quantity: 2 },
      { variantId: A, quantity: 5 }, // repetido
      { variantId: 'abc', quantity: 1 }, // id inválido
      { variantId: B, quantity: 500 }, // quantidade absurda
      { variantId: B, quantity: -1 },
      'texto',
    ];
    expect(parseStoredCart(JSON.stringify(messy))).toEqual([{ variantId: A, quantity: 2 }]);
  });
});

import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { prisma, resetDatabase } from './helpers.js';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

/** Brinco em promoção (69,90 por 54,90) com 3 cores e estoques diferentes. */
async function createCatalog() {
  const category = await prisma.category.create({ data: { name: 'Brincos', slug: 'brincos' } });
  const product = await prisma.product.create({
    data: {
      name: 'Brinco Gota',
      slug: 'brinco-gota',
      description: 'Brinco de cristal.',
      priceCents: 6990,
      promoPriceCents: 5490,
      salePriceCents: 5490,
      categoryId: category.id,
      variants: {
        create: [
          { sku: 'BRI-CRIS', color: 'Cristal', stock: 20 },
          { sku: 'BRI-ROSA', color: 'Rosa', stock: 2 },
          { sku: 'BRI-AZUL', color: 'Azul', stock: 0 },
          { sku: 'BRI-VERD', color: 'Verde', stock: 5, isActive: false },
        ],
      },
    },
    include: { variants: true },
  });
  const v = (color: string) => product.variants.find((variant) => variant.color === color)!.id;
  return { product, cristal: v('Cristal'), rosa: v('Rosa'), azul: v('Azul'), verde: v('Verde') };
}

const quote = (items: unknown) => request(app).post('/api/cart/quote').send({ items });

describe('POST /api/cart/quote', () => {
  it('calcula com o preço do banco (promocional) e cobra frete abaixo de R$ 199', async () => {
    const { cristal } = await createCatalog();
    const res = await quote([{ variantId: cristal, quantity: 2 }]);

    expect(res.status).toBe(200);
    expect(res.body.cart).toMatchObject({
      itemCount: 2,
      subtotalCents: 10980, // 2 x 54,90
      shippingCents: 1500,
      totalCents: 12480,
      freeShippingFromCents: 19900,
      hasIssues: false,
    });
    expect(res.body.cart.items[0]).toMatchObject({
      status: 'ok',
      productName: 'Brinco Gota',
      variantLabel: 'Cristal',
      unitPriceCents: 5490,
      originalPriceCents: 6990,
      totalCents: 10980,
      maxQuantity: 10, // limite por item, mesmo com 20 em estoque
    });
  });

  it('frete grátis a partir de R$ 199', async () => {
    const { cristal } = await createCatalog();
    const res = await quote([{ variantId: cristal, quantity: 4 }]); // 219,60
    expect(res.body.cart).toMatchObject({ subtotalCents: 21960, shippingCents: 0 });
  });

  it('ignora qualquer preço enviado pelo navegador', async () => {
    const { cristal } = await createCatalog();
    const res = await quote([{ variantId: cristal, quantity: 1, unitPriceCents: 1 }]);
    expect(res.body.cart.subtotalCents).toBe(5490);
  });

  it('ajusta a quantidade ao estoque e marca o que está indisponível', async () => {
    const { rosa, azul, verde, cristal } = await createCatalog();
    const res = await quote([
      { variantId: rosa, quantity: 5 }, // só tem 2
      { variantId: azul, quantity: 1 }, // esgotado
      { variantId: verde, quantity: 1 }, // variação desativada
      { variantId: randomUUID(), quantity: 1 }, // não existe mais
      { variantId: cristal, quantity: 1 },
    ]);

    const items = res.body.cart.items;
    expect(items.map((i: { status: string }) => i.status)).toEqual([
      'reduced',
      'unavailable',
      'unavailable',
      'unavailable',
      'ok',
    ]);
    expect(items[0]).toMatchObject({ quantity: 2, requestedQuantity: 5, maxQuantity: 2 });
    expect(items[1]).toMatchObject({ quantity: 0, totalCents: 0, productName: 'Brinco Gota' });
    expect(items[3]).toMatchObject({ productName: null, quantity: 0 });
    // Só entram no total: 2 rosas + 1 cristal
    expect(res.body.cart).toMatchObject({ itemCount: 3, subtotalCents: 16470, hasIssues: true });
  });

  it('produto desativado fica indisponível', async () => {
    const { product, cristal } = await createCatalog();
    await prisma.product.update({ where: { id: product.id }, data: { isActive: false } });
    const res = await quote([{ variantId: cristal, quantity: 1 }]);
    expect(res.body.cart.items[0].status).toBe('unavailable');
    expect(res.body.cart).toMatchObject({ subtotalCents: 0, shippingCents: 0 });
  });

  it('não revela o código interno (SKU) nem o estoque exato', async () => {
    const { cristal } = await createCatalog();
    const res = await quote([{ variantId: cristal, quantity: 1 }]);
    const text = JSON.stringify(res.body);
    expect(text).not.toContain('BRI-CRIS');
    expect(text).not.toContain('"stock"');
    expect(res.body.cart.items[0].maxQuantity).toBe(10); // e não 20
  });

  it('sacola vazia: tudo zero, sem frete', async () => {
    const res = await quote([]);
    expect(res.body.cart).toMatchObject({ items: [], subtotalCents: 0, shippingCents: 0 });
  });

  it.each([
    ['quantidade zero', [{ variantId: randomUUID(), quantity: 0 }]],
    ['quantidade acima de 10', [{ variantId: randomUUID(), quantity: 11 }]],
    ['quantidade quebrada', [{ variantId: randomUUID(), quantity: 1.5 }]],
    ['id inválido', [{ variantId: 'abc', quantity: 1 }]],
    [
      'item repetido',
      Array(2).fill({ variantId: '00000000-0000-4000-8000-000000000000', quantity: 1 }),
    ],
    [
      'mais de 30 itens',
      Array.from({ length: 31 }, () => ({ variantId: randomUUID(), quantity: 1 })),
    ],
  ])('recusa %s', async (_name, items) => {
    const res = await quote(items);
    expect(res.status).toBe(400);
  });
});

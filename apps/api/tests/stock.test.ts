import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { loggedAgent, prisma, resetDatabase } from './helpers.js';

let productId: string;
let dourado: string;
let prata: string;

beforeEach(async () => {
  await resetDatabase();
  const category = await prisma.category.create({ data: { name: 'Anéis', slug: 'aneis' } });
  const product = await prisma.product.create({
    data: {
      name: 'Anel Sol',
      slug: 'anel-sol',
      description: 'Anel.',
      priceCents: 3000,
      salePriceCents: 3000,
      categoryId: category.id,
      variants: {
        create: [
          { sku: 'SOL-DOUR', color: 'Dourado', stock: 5 },
          { sku: 'SOL-PRAT', color: 'Prata', stock: 0 },
        ],
      },
    },
    include: { variants: true },
  });
  productId = product.id;
  dourado = product.variants.find((v) => v.color === 'Dourado')!.id;
  prata = product.variants.find((v) => v.color === 'Prata')!.id;
  // Um produto com estoque folgado, para os filtros
  await prisma.product.create({
    data: {
      name: 'Anel Lua',
      slug: 'anel-lua',
      description: 'Anel.',
      priceCents: 3000,
      salePriceCents: 3000,
      categoryId: category.id,
      variants: { create: { sku: 'LUA', color: 'Dourado', stock: 20 } },
    },
  });
});
afterAll(() => prisma.$disconnect());

const admin = async () => (await loggedAgent('admin@exemplo.com', 'ADMIN')).agent;
const url = (variantId: string, product = productId) =>
  `/api/admin/products/${product}/variants/${variantId}/stock`;

describe('ajuste rápido de estoque', () => {
  it('só o admin', async () => {
    expect((await request(app).patch(url(dourado)).send({ delta: 1 })).status).toBe(401);
    const { agent } = await loggedAgent('cliente@exemplo.com');
    expect((await agent.patch(url(dourado)).send({ delta: 1 })).status).toBe(403);
  });

  it('soma e subtrai, sem deixar negativo', async () => {
    const agent = await admin();
    expect((await agent.patch(url(dourado)).send({ delta: -2 })).body.variant.stock).toBe(3);
    expect((await agent.patch(url(prata)).send({ delta: 4 })).body.variant.stock).toBe(4);

    const negative = await agent.patch(url(dourado)).send({ delta: -4 });
    expect(negative.status).toBe(409);
    expect(negative.body.error.message).toBe('O estoque não pode ficar negativo');
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: dourado } })).stock).toBe(
      3,
    );

    expect((await agent.patch(url(dourado)).send({ delta: 0 })).status).toBe(400);
    expect((await agent.patch(url(dourado)).send({ delta: 1.5 })).status).toBe(400);
  });

  it('variação de outro produto: 404', async () => {
    const agent = await admin();
    const other = await prisma.product.findUniqueOrThrow({ where: { slug: 'anel-lua' } });
    const res = await agent.patch(url(dourado, other.id)).send({ delta: 1 });
    expect(res.status).toBe(404);
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: dourado } })).stock).toBe(
      5,
    );
  });

  it('vários toques ao mesmo tempo: nenhum se perde', async () => {
    const agent = await admin();
    await Promise.all(
      Array.from({ length: 5 }, () => agent.patch(url(dourado)).send({ delta: 1 })),
    );
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: dourado } })).stock).toBe(
      10,
    );
  });

  it('lista traz as variações e filtra por estoque', async () => {
    const agent = await admin();
    const slugs = async (stock: string) =>
      ((await agent.get(`/api/admin/products?stock=${stock}`)).body.items as { slug: string }[])
        .map((p) => p.slug)
        .sort();

    const list = await agent.get('/api/admin/products');
    const sol = list.body.items.find((p: { slug: string }) => p.slug === 'anel-sol');
    expect(sol).toMatchObject({ totalStock: 5, outOfStockCount: 1 });
    expect(sol.variants.map((v: { color: string; stock: number }) => [v.color, v.stock])).toEqual([
      ['Dourado', 5],
      ['Prata', 0],
    ]);

    expect(await slugs('out')).toEqual(['anel-sol']);
    expect(await slugs('low')).toEqual(['anel-sol']);
    expect(await slugs('all')).toEqual(['anel-lua', 'anel-sol']);

    // Variação desativada não conta como esgotada
    await prisma.productVariant.update({ where: { id: prata }, data: { isActive: false } });
    expect(await slugs('out')).toEqual([]);
  });
});

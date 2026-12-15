import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { prisma, resetDatabase } from './helpers.js';

let categoryId: string;
const product = (slug: string, isActive = true) =>
  prisma.product.create({
    data: {
      name: slug,
      slug,
      description: 'Peça linda.',
      priceCents: 2000,
      salePriceCents: 2000,
      categoryId,
      isActive,
      variants: { create: { sku: `SKU-${slug}`, color: 'Dourado', stock: 2 } },
    },
  });

const favorites = async (ids: string) =>
  (await request(app).get(`/api/favorites?ids=${ids}`)).body.products as { slug: string }[];

beforeEach(async () => {
  await resetDatabase();
  categoryId = (await prisma.category.create({ data: { name: 'Colares', slug: 'colares' } })).id;
});
afterAll(() => prisma.$disconnect());

describe('GET /api/favorites', () => {
  it('devolve os cards na ordem pedida, sem os inativos', async () => {
    const sol = await product('colar-sol');
    const lua = await product('colar-lua');
    const off = await product('colar-off', false);
    const res = await favorites([lua.id, off.id, sol.id].join(','));
    expect(res.map((p) => p.slug)).toEqual(['colar-lua', 'colar-sol']);
    expect(res[0]).toMatchObject({ inStock: true, category: { slug: 'colares' } });
  });

  it('ignora ids estranhos e lista vazia', async () => {
    const sol = await product('colar-sol');
    expect(await favorites(`abc,${sol.id},${sol.id},'; drop table`)).toHaveLength(1);
    expect(await favorites('')).toEqual([]);
    expect((await request(app).get('/api/favorites')).body.products).toEqual([]);
  });
});

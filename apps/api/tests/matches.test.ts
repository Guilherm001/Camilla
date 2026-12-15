import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { pickMatches, type MatchInfo } from '../src/modules/products/products.related.js';
import { prisma, resetDatabase } from './helpers.js';

let n = 0;
const info = (data: Partial<MatchInfo> & { id: string; categoryId: string }): MatchInfo => ({
  collectionIds: [],
  colors: [],
  createdAt: new Date(2026, 0, ++n),
  ...data,
});

describe('regra do "Combina com"', () => {
  const colar = info({
    id: 'colar',
    categoryId: 'colares',
    colors: ['Dourado'],
    collectionIds: ['natal'],
  });

  it('só sugere outras categorias e prefere mesma coleção e mesma cor', () => {
    const outros = [
      info({ id: 'outro-colar', categoryId: 'colares', colors: ['Dourado'] }),
      info({ id: 'brinco-prata', categoryId: 'brincos', colors: ['Prata'] }),
      info({ id: 'brinco-dourado', categoryId: 'brincos', colors: ['  dôurado '] }),
      info({
        id: 'pulseira-natal-dourada',
        categoryId: 'pulseiras',
        colors: ['Dourado'],
        collectionIds: ['natal'],
      }),
      info({ id: 'anel-natal', categoryId: 'aneis', colors: [null], collectionIds: ['natal'] }),
    ];
    expect(pickMatches(colar, outros).map((p) => p.id)).toEqual([
      'pulseira-natal-dourada',
      'anel-natal',
      'brinco-dourado',
      'brinco-prata',
    ]);
  });

  it('no máximo 2 da mesma categoria, mas completa se faltar variedade', () => {
    const brincos = [1, 2, 3, 4, 5].map((i) => info({ id: `brinco-${i}`, categoryId: 'brincos' }));
    const anel = info({ id: 'anel', categoryId: 'aneis' });
    const picked = pickMatches(colar, [...brincos, anel]).map((p) => p.id);
    // O anel é o mais novo; depois 2 brincos; o 3º brinco só entra para completar
    expect(picked).toEqual(['anel', 'brinco-5', 'brinco-4', 'brinco-3']);
  });
});

describe('GET /api/products/:slug/matches', () => {
  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  async function product(
    slug: string,
    categoryId: string,
    color: string,
    extra: { stock?: number; isActive?: boolean } = {},
  ) {
    return prisma.product.create({
      data: {
        name: slug,
        slug,
        description: 'Peça linda.',
        priceCents: 2000,
        salePriceCents: 2000,
        categoryId,
        isActive: extra.isActive ?? true,
        variants: { create: { sku: `SKU-${slug}`, color, stock: extra.stock ?? 5 } },
      },
    });
  }

  it('devolve cards de outras categorias, com estoque e ativos', async () => {
    const colares = (await prisma.category.create({ data: { name: 'Colares', slug: 'colares' } }))
      .id;
    const brincos = (await prisma.category.create({ data: { name: 'Brincos', slug: 'brincos' } }))
      .id;
    await product('colar-sol', colares, 'Dourado');
    await product('colar-lua', colares, 'Dourado');
    await product('brinco-dourado', brincos, 'Dourado');
    await product('brinco-prata', brincos, 'Prata');
    await product('brinco-esgotado', brincos, 'Dourado', { stock: 0 });
    await product('brinco-inativo', brincos, 'Dourado', { isActive: false });

    const res = await request(app).get('/api/products/colar-sol/matches');
    expect(res.status).toBe(200);
    expect(res.body.products.map((p: { slug: string }) => p.slug)).toEqual([
      'brinco-dourado',
      'brinco-prata',
    ]);
    expect(res.body.products[0]).toMatchObject({ inStock: true, category: { slug: 'brincos' } });
    expect(res.body.products[0]).not.toHaveProperty('categoryId');
    expect(res.body.products[0]).not.toHaveProperty('collections');
  });

  it('produto inexistente ou inativo: 404', async () => {
    const colares = (await prisma.category.create({ data: { name: 'Colares', slug: 'colares' } }))
      .id;
    await product('colar-off', colares, 'Dourado', { isActive: false });
    expect((await request(app).get('/api/products/colar-off/matches')).status).toBe(404);
    expect((await request(app).get('/api/products/nao-existe/matches')).status).toBe(404);
  });
});

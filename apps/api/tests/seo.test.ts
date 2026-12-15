import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { listSitemapEntries, renderSitemap } from '../src/seo.js';
import { prisma, resetDatabase } from './helpers.js';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

async function product(slug: string, categoryId: string, isActive = true) {
  return prisma.product.create({
    data: {
      name: slug,
      slug,
      description: 'Peça linda.',
      priceCents: 1000,
      salePriceCents: 1000,
      isActive,
      categoryId,
    },
  });
}

describe('sitemap', () => {
  it('lista início, vitrine, categorias com produtos, produtos ativos e privacidade', async () => {
    const colares = await prisma.category.create({ data: { name: 'Colares', slug: 'colares' } });
    const vazia = await prisma.category.create({ data: { name: 'Vazia', slug: 'vazia' } });
    await product('colar-duplo', colares.id);
    await product('colar-antigo', vazia.id, false); // inativo: a categoria fica "vazia"

    const paths = (await listSitemapEntries()).map((entry) => entry.path);
    expect(paths).toEqual([
      '/',
      '/produtos',
      '/produtos?categoria=colares',
      '/produto/colar-duplo',
      '/privacidade',
    ]);
  });

  it('o XML escapa o "&" e usa endereços completos', () => {
    const xml = renderSitemap('https://mylla.exemplo.com', [{ path: '/produtos?categoria=a&b' }]);
    expect(xml).toContain('<loc>https://mylla.exemplo.com/produtos?categoria=a&amp;b</loc>');
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
  });
});

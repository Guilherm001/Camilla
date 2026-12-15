import { escapeHtml } from './lib/html.js';
import { prisma } from './lib/prisma.js';

// Arquivos que o Google procura sozinho na raiz do site:
// - /robots.txt: o que ele pode visitar e onde fica o sitemap;
// - /sitemap.xml: a lista de páginas da loja (produtos e categorias), com a data
//   da última mudança, para o Google achar tudo sem depender de links.

export type SitemapEntry = { path: string; lastModified?: Date };

/** Áreas que o Google não precisa visitar (dependem de login ou são só da API). */
const DISALLOWED = ['/api/', '/admin', '/minha-conta', '/finalizar', '/pedido-confirmado'];

export function renderRobots(origin: string) {
  return [
    'User-agent: *',
    ...DISALLOWED.map((path) => `Disallow: ${path}`),
    '',
    `Sitemap: ${new URL('/sitemap.xml', origin).toString()}`,
    '',
  ].join('\n');
}

/** Páginas públicas que entram no sitemap: início, vitrine, categorias, coleções e produtos. */
export async function listSitemapEntries(): Promise<SitemapEntry[]> {
  const [products, categories, collections] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true },
      select: { slug: true, updatedAt: true },
      orderBy: { createdAt: 'desc' },
    }),
    // Só categorias com algum produto na vitrine (página vazia não ajuda ninguém)
    prisma.category.findMany({
      where: { products: { some: { isActive: true } } },
      select: { slug: true, updatedAt: true },
      orderBy: { name: 'asc' },
    }),
    // Coleções ligadas e com produto na vitrine
    prisma.collection.findMany({
      where: { isActive: true, products: { some: { isActive: true } } },
      select: { slug: true, updatedAt: true },
      orderBy: { name: 'asc' },
    }),
  ]);
  const newest = products[0]?.updatedAt;

  return [
    { path: '/', lastModified: newest },
    { path: '/produtos', lastModified: newest },
    ...categories.map((category) => ({
      path: `/produtos?categoria=${encodeURIComponent(category.slug)}`,
      lastModified: category.updatedAt,
    })),
    ...collections.map((collection) => ({
      path: `/produtos?colecao=${encodeURIComponent(collection.slug)}`,
      lastModified: collection.updatedAt,
    })),
    ...products.map((product) => ({
      path: `/produto/${encodeURIComponent(product.slug)}`,
      lastModified: product.updatedAt,
    })),
    { path: '/privacidade' },
  ];
}

export function renderSitemap(origin: string, entries: SitemapEntry[]) {
  const urls = entries.map((entry) => {
    const loc = `<loc>${escapeHtml(new URL(entry.path, origin).toString())}</loc>`;
    const lastmod = entry.lastModified
      ? `<lastmod>${entry.lastModified.toISOString().slice(0, 10)}</lastmod>`
      : '';
    return `  <url>${loc}${lastmod}</url>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

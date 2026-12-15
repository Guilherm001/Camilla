import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';
import { injectMeta, resolvePageMeta, type PageMeta } from './page-meta.js';
import { listSitemapEntries, renderRobots, renderSitemap, type SitemapEntry } from './seo.js';

type ServeWebAppOptions = {
  /** Endereço público do site (ex.: https://mylla-acessorios.onrender.com) */
  origin: string;
  /** Quem decide a prévia de cada página (os testes trocam por uma de mentira) */
  resolveMeta?: (pathname: string, query: URLSearchParams, origin: string) => Promise<PageMeta>;
  /** Páginas do sitemap.xml (os testes trocam por uma lista de mentira) */
  listSitemap?: () => Promise<SitemapEntry[]>;
  /** Código do Google Search Console, para provar que o site é da loja */
  googleSiteVerification?: string;
};

/**
 * Em produção, a própria API entrega o site (a pasta apps/web/dist do build).
 * Site e API ficam no mesmo endereço: o cookie de login funciona sem CORS
 * e basta um serviço na hospedagem.
 *
 * - /assets/*: arquivos com o "hash" no nome (mudam a cada build), cache longo;
 * - qualquer outra página (/produtos, /minha-conta...) recebe o index.html e o
 *   React Router decide o que mostrar. /api e /uploads ficam de fora.
 * - No index.html entra a "prévia" da página (título, descrição e foto), que o
 *   WhatsApp e o Instagram leem sem rodar o JavaScript. Ver page-meta.ts.
 */
export function serveWebApp(app: Express, distDir: string, options: ServeWebAppOptions) {
  const root = path.resolve(distDir);
  const indexPath = path.join(root, 'index.html');
  if (!existsSync(indexPath)) {
    throw new Error(`WEB_DIST_DIR: não encontrei ${indexPath}. Rode o build do site antes.`);
  }
  // Lido uma vez só: o build não muda enquanto a API está rodando
  const indexHtml = readFileSync(indexPath, 'utf8');
  const resolveMeta = options.resolveMeta ?? resolvePageMeta;
  const listSitemap = options.listSitemap ?? listSitemapEntries;

  // Para o Google (ver seo.ts)
  app.get('/robots.txt', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('text/plain').send(renderRobots(options.origin));
  });
  app.get('/sitemap.xml', async (_req, res) => {
    const entries = await listSitemap();
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('application/xml').send(renderSitemap(options.origin, entries));
  });

  app.use(
    '/assets',
    express.static(path.join(root, 'assets'), {
      index: false,
      fallthrough: false, // arquivo que não existe: 404, e não o index.html
      immutable: true,
      maxAge: '1y',
    }),
  );
  // Favicon, imagens e fontes da pasta public (nomes fixos: cache curto)
  app.use(express.static(root, { index: false, dotfiles: 'deny', maxAge: '1h' }));

  app.get(/^\/(?!api(?:\/|$)|uploads(?:\/|$)).*/, async (req, res) => {
    const url = new URL(req.originalUrl, options.origin);
    let html = indexHtml;
    let status = 200;
    try {
      const meta = await resolveMeta(url.pathname, url.searchParams, options.origin);
      meta.googleSiteVerification = options.googleSiteVerification;
      html = injectMeta(indexHtml, meta);
      status = meta.status ?? 200;
    } catch (error) {
      // Banco fora do ar, por exemplo: o site abre do mesmo jeito, com a prévia padrão
      console.error('Não foi possível montar a prévia da página:', error);
    }
    // O index.html nunca fica em cache: assim o navegador sempre pega o build novo
    res.setHeader('Cache-Control', 'no-cache');
    res.status(status).type('html').send(html);
  });
}

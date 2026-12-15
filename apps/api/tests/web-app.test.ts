import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import express from 'express';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import type { PageMeta } from '../src/page-meta.js';
import { serveWebApp } from '../src/web-app.js';

const ORIGIN = 'https://loja.exemplo.com';

/** Prévia de mentira: o título diz qual página foi pedida. */
async function fakeMeta(pathname: string, query: URLSearchParams): Promise<PageMeta> {
  return {
    status: pathname === '/produto/sumiu' ? 404 : undefined,
    title: `Página ${pathname}${query.size ? `?${query}` : ''}`,
    description: 'Descrição',
    url: ORIGIN + pathname,
    image: { url: `${ORIGIN}/compartilhar.jpg`, alt: 'Mylla' },
    type: 'website',
  };
}

// Um "build" de mentira do site, numa pasta temporária
const dist = mkdtempSync(path.join(tmpdir(), 'mylla-web-'));
mkdirSync(path.join(dist, 'assets'));
writeFileSync(
  path.join(dist, 'index.html'),
  '<!doctype html><head><!-- meta:inicio --><title>Padrão</title><!-- meta:fim --></head><div id="root"></div>',
);
writeFileSync(path.join(dist, 'assets', 'index-abc123.js'), 'console.log(1)');
writeFileSync(path.join(dist, 'favicon.svg'), '<svg></svg>');

afterAll(() => rmSync(dist, { recursive: true, force: true }));

function makeApp(resolveMeta: typeof fakeMeta = fakeMeta) {
  const app = express();
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api', (_req, res) => res.status(404).json({ error: 'api' }));
  serveWebApp(app, dist, {
    origin: ORIGIN,
    resolveMeta,
    listSitemap: async () => [
      { path: '/produto/colar', lastModified: new Date('2026-12-15T10:00:00Z') },
    ],
    googleSiteVerification: 'codigo-do-google-123',
  });
  return app;
}

describe('a API entrega o site', () => {
  it('qualquer página do site recebe o index.html, sem cache', async () => {
    const app = makeApp();
    for (const url of ['/', '/produtos', '/minha-conta/pedidos/1001', '/admin/configuracoes']) {
      const res = await request(app).get(url);
      expect(res.status, url).toBe(200);
      expect(res.text).toContain('<div id="root">');
      expect(res.headers['cache-control']).toBe('no-cache');
    }
  });

  it('arquivos do build: cache longo; arquivo que não existe dá 404', async () => {
    const app = makeApp();
    const js = await request(app).get('/assets/index-abc123.js');
    expect(js.status).toBe(200);
    expect(js.headers['cache-control']).toMatch(/max-age=31536000.*immutable/);
    expect((await request(app).get('/assets/sumiu.js')).status).toBe(404);
    expect((await request(app).get('/favicon.svg')).status).toBe(200);
  });

  it('não engole a API nem as fotos', async () => {
    const app = makeApp();
    expect((await request(app).get('/api/health')).body).toEqual({ status: 'ok' });
    expect((await request(app).get('/api/nao-existe')).body).toEqual({ error: 'api' });
    expect((await request(app).get('/uploads/foto.webp')).status).toBe(404);
    expect((await request(app).get('/apiarios')).status).toBe(200); // só /api/ é da API
  });

  it('sem o build do site, avisa na hora de subir', () => {
    expect(() => serveWebApp(express(), path.join(dist, 'nao-existe'), { origin: ORIGIN })).toThrow(
      /build do site/,
    );
  });

  it('cada página recebe a sua prévia no lugar da padrão', async () => {
    const res = await request(makeApp()).get('/produto/colar?ref=whats');
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain('<title>Página /produto/colar?ref=whats</title>');
    expect(res.text).toContain(
      '<meta property="og:image" content="https://loja.exemplo.com/compartilhar.jpg" />',
    );
    expect(res.text).not.toContain('Padrão');
    expect(res.text).toContain('<div id="root">');
  });

  it('produto que não existe: a página abre, mas com 404 para o Google', async () => {
    const res = await request(makeApp()).get('/produto/sumiu');
    expect(res.status).toBe(404);
    expect(res.text).toContain('<div id="root">');
  });

  it('código de verificação do Google em todas as páginas', async () => {
    const res = await request(makeApp()).get('/');
    expect(res.text).toContain(
      '<meta name="google-site-verification" content="codigo-do-google-123" />',
    );
  });

  it('robots.txt e sitemap.xml para o Google', async () => {
    const robots = await request(makeApp()).get('/robots.txt');
    expect(robots.status).toBe(200);
    expect(robots.headers['content-type']).toMatch(/text\/plain/);
    expect(robots.text).toContain('Disallow: /admin');
    expect(robots.text).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);

    const sitemap = await request(makeApp()).get('/sitemap.xml');
    expect(sitemap.status).toBe(200);
    expect(sitemap.headers['content-type']).toMatch(/xml/);
    expect(sitemap.text).toContain(
      `<url><loc>${ORIGIN}/produto/colar</loc><lastmod>2026-12-15</lastmod></url>`,
    );
  });

  it('se a prévia falhar (ex.: banco fora do ar), a página abre com a padrão', async () => {
    const res = await request(
      makeApp(async () => {
        throw new Error('banco fora do ar');
      }),
    ).get('/produto/colar');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>Padrão</title>');
  });
});

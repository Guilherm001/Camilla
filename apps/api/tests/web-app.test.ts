import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import express from 'express';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { serveWebApp } from '../src/web-app.js';

// Um "build" de mentira do site, numa pasta temporária
const dist = mkdtempSync(path.join(tmpdir(), 'mylla-web-'));
mkdirSync(path.join(dist, 'assets'));
writeFileSync(path.join(dist, 'index.html'), '<!doctype html><div id="root"></div>');
writeFileSync(path.join(dist, 'assets', 'index-abc123.js'), 'console.log(1)');
writeFileSync(path.join(dist, 'favicon.svg'), '<svg></svg>');

afterAll(() => rmSync(dist, { recursive: true, force: true }));

function makeApp() {
  const app = express();
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api', (_req, res) => res.status(404).json({ error: 'api' }));
  serveWebApp(app, dist);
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
    expect(() => serveWebApp(express(), path.join(dist, 'nao-existe'))).toThrow(/build do site/);
  });
});

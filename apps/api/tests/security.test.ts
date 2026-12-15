import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { EXAMPLE_JWT_SECRET, envSchema, withHostingDefaults } from '../src/config/env.js';
import { DEFAULT_PASSWORD, createUser, prisma, resetDatabase } from './helpers.js';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

const WEB_ORIGIN = 'http://localhost:5173';
const EVIL_ORIGIN = 'https://site-malicioso.com';

describe('proteção contra pedidos de outros sites (CSRF)', () => {
  it('recusa alterações vindas de outra origem', async () => {
    await createUser({ email: 'maria@exemplo.com' });
    const res = await request(app)
      .post('/api/auth/login')
      .set('Origin', EVIL_ORIGIN)
      .send({ email: 'maria@exemplo.com', password: DEFAULT_PASSWORD });

    expect(res.status).toBe(403);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('aceita alterações vindas do nosso front', async () => {
    await createUser({ email: 'maria@exemplo.com' });
    const res = await request(app)
      .post('/api/auth/login')
      .set('Origin', WEB_ORIGIN)
      .send({ email: 'maria@exemplo.com', password: DEFAULT_PASSWORD });
    expect(res.status).toBe(200);
  });

  it('leituras públicas continuam liberadas para qualquer origem', async () => {
    const res = await request(app).get('/api/products').set('Origin', EVIL_ORIGIN);
    expect(res.status).toBe(200);
  });
});

describe('cabeçalhos de segurança', () => {
  it('dados pessoais não ficam em cache; a vitrine pode ficar', async () => {
    expect((await request(app).get('/api/auth/me')).headers['cache-control']).toBe('no-store');
    expect((await request(app).get('/api/admin/products')).headers['cache-control']).toBe(
      'no-store',
    );
    expect((await request(app).get('/api/products')).headers['cache-control']).toBeUndefined();
  });

  it('helmet: não revela o Express e impede o navegador de "adivinhar" o tipo do arquivo', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeDefined();
  });
});

describe('variáveis de ambiente', () => {
  const base = {
    DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
    JWT_SECRET: 'um-segredo-aleatorio-bem-comprido-com-mais-de-32',
    WEB_ORIGIN: 'https://www.myllaacessorios.com.br',
  };

  it('aceita uma configuração de produção correta', () => {
    expect(envSchema.safeParse({ ...base, NODE_ENV: 'production' }).success).toBe(true);
  });

  it('em produção, recusa o segredo de exemplo e site sem HTTPS', () => {
    const result = envSchema.safeParse({
      ...base,
      NODE_ENV: 'production',
      JWT_SECRET: EXAMPLE_JWT_SECRET,
      WEB_ORIGIN: 'http://meusite.com',
    });
    expect(result.success).toBe(false);
    const paths = result.error!.issues.map((issue) => issue.path.join('.'));
    expect(paths).toEqual(expect.arrayContaining(['JWT_SECRET', 'WEB_ORIGIN']));
  });

  it('em desenvolvimento, o exemplo e o http://localhost são aceitos', () => {
    const result = envSchema.safeParse({
      ...base,
      JWT_SECRET: EXAMPLE_JWT_SECRET,
      WEB_ORIGIN: 'http://localhost:5173',
    });
    expect(result.success).toBe(true);
  });

  it('segredo curto é recusado sempre', () => {
    expect(envSchema.safeParse({ ...base, JWT_SECRET: 'curto' }).success).toBe(false);
  });

  it('no Render, o endereço público vira o padrão de WEB_ORIGIN e API_PUBLIC_URL', () => {
    const render = withHostingDefaults({ RENDER_EXTERNAL_URL: 'https://mylla.onrender.com' });
    expect(render).toMatchObject({
      WEB_ORIGIN: 'https://mylla.onrender.com',
      API_PUBLIC_URL: 'https://mylla.onrender.com',
    });
    // Preenchida à mão, vale a escolhida (ex.: domínio próprio)
    const custom = withHostingDefaults({
      RENDER_EXTERNAL_URL: 'https://mylla.onrender.com',
      WEB_ORIGIN: 'https://www.mylla.com.br',
    });
    expect(custom.WEB_ORIGIN).toBe('https://www.mylla.com.br');
    // Fora do Render, nada muda
    expect(withHostingDefaults({ WEB_ORIGIN: 'http://localhost:5173' })).toEqual({
      WEB_ORIGIN: 'http://localhost:5173',
    });
  });

  it('Cloudinary: lê o formato do painel e recusa outro formato sem mostrar o valor', () => {
    const ok = envSchema.safeParse({
      ...base,
      CLOUDINARY_URL: 'cloudinary://123:segredo-xyz@mylla',
    });
    expect(ok.data?.CLOUDINARY_URL).toEqual({
      apiKey: '123',
      apiSecret: 'segredo-xyz',
      cloudName: 'mylla',
    });
    expect(
      envSchema.safeParse({ ...base, CLOUDINARY_URL: '' }).data?.CLOUDINARY_URL,
    ).toBeUndefined();

    const bad = envSchema.safeParse({ ...base, CLOUDINARY_URL: 'segredo-xyz' });
    expect(bad.success).toBe(false);
    expect(JSON.stringify(bad.error!.issues)).not.toContain('segredo-xyz');
  });
});

import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';

const OLD_HOST = 'mylla-acessorios.onrender.com';

describe('endereço antigo do Render', () => {
  it('manda as páginas para o endereço oficial, na mesma página', async () => {
    const res = await request(app).get('/produtos?categoria=aneis').set('Host', OLD_HOST);
    expect(res.status).toBe(301);
    expect(res.headers.location).toBe(`${env.WEB_ORIGIN}/produtos?categoria=aneis`);
  });

  it('não redireciona a API (saúde e avisos do Mercado Pago)', async () => {
    const health = await request(app).get('/api/health').set('Host', OLD_HOST);
    expect(health.status).toBe(200);

    const webhook = await request(app).post('/api/webhooks/mercado-pago').set('Host', OLD_HOST);
    expect(webhook.status).not.toBe(301);
  });

  it('não mexe em quem já está no endereço oficial', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
  });

  it('não redireciona quando o oficial ainda é o próprio endereço do Render', async () => {
    const original = env.WEB_ORIGIN;
    env.WEB_ORIGIN = `https://${OLD_HOST}`;
    try {
      const res = await request(app).get('/produtos').set('Host', OLD_HOST);
      expect(res.status).not.toBe(301);
    } finally {
      env.WEB_ORIGIN = original;
    }
  });
});

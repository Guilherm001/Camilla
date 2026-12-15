import { existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { loggedAgent, prisma, resetDatabase } from './helpers.js';
import { TEST_UPLOADS_DIR } from './test-env.js';

const pngImage = (width = 3000, height = 1200) =>
  sharp({ create: { width, height, channels: 3, background: '#e8869f' } })
    .png()
    .toBuffer();

const localPath = (url: string) => path.join(TEST_UPLOADS_DIR, url.replace('/uploads/', ''));

const texts = {
  enabled: false,
  title: 'Coleção de Natal',
  subtitle: 'Peças douradas para brilhar nas festas',
  buttonText: 'Ver coleção',
  link: '/produtos?categoria=colares',
};

const admin = async () => (await loggedAgent('admin@exemplo.com', 'ADMIN')).agent;
const publicBanner = async () => (await request(app).get('/api/home')).body.banner;

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('banner da página inicial', () => {
  it('só o admin mexe no banner', async () => {
    expect((await request(app).get('/api/admin/banner')).status).toBe(401);
    const { agent } = await loggedAgent('cliente@exemplo.com');
    expect((await agent.put('/api/admin/banner').send(texts)).status).toBe(403);
    expect((await agent.post('/api/admin/banner/image')).status).toBe(403);
  });

  it('começa desligado e a loja não mostra nada', async () => {
    const agent = await admin();
    const res = await agent.get('/api/admin/banner');
    expect(res.body.banner).toMatchObject({ enabled: false, imageUrl: null, link: '/produtos' });
    expect(await publicBanner()).toBeNull();
  });

  it('não liga sem foto', async () => {
    const agent = await admin();
    const res = await agent.put('/api/admin/banner').send({ ...texts, enabled: true });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.enabled[0]).toMatch(/foto/);
  });

  it('foto + textos + ligar: a loja mostra o banner', async () => {
    const agent = await admin();
    const upload = await agent
      .post('/api/admin/banner/image')
      .attach('image', await pngImage(), 'banner.png');
    expect(upload.status).toBe(200);
    const imageUrl: string = upload.body.banner.imageUrl;
    expect(imageUrl).toMatch(/^\/uploads\/banner\/.+\.webp$/);

    // Reduzida para no máximo 1920 px e convertida para WebP
    const meta = await sharp(localPath(imageUrl)).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(1920);

    // Salvo mas desligado: a loja ainda não mostra
    await agent.put('/api/admin/banner').send(texts);
    expect(await publicBanner()).toBeNull();

    const on = await agent.put('/api/admin/banner').send({ ...texts, enabled: true });
    expect(on.status).toBe(200);
    expect(await publicBanner()).toEqual({
      imageUrl,
      title: 'Coleção de Natal',
      subtitle: 'Peças douradas para brilhar nas festas',
      buttonText: 'Ver coleção',
      link: '/produtos?categoria=colares',
    });
  });

  it('trocar a foto apaga a antiga; tirar a foto desliga o banner', async () => {
    const agent = await admin();
    const first = (
      await agent.post('/api/admin/banner/image').attach('image', await pngImage(), 'a.png')
    ).body.banner.imageUrl;
    await agent.put('/api/admin/banner').send({ ...texts, enabled: true });

    const second = (
      await agent.post('/api/admin/banner/image').attach('image', await pngImage(800, 400), 'b.png')
    ).body.banner.imageUrl;
    expect(second).not.toBe(first);
    expect(existsSync(localPath(first))).toBe(false);
    expect(existsSync(localPath(second))).toBe(true);

    const removed = await agent.delete('/api/admin/banner/image');
    expect(removed.body.banner).toMatchObject({ imageUrl: null, enabled: false });
    expect(existsSync(localPath(second))).toBe(false);
    expect(await publicBanner()).toBeNull();
  });

  it('recusa arquivo que não é imagem', async () => {
    const agent = await admin();
    const res = await agent
      .post('/api/admin/banner/image')
      .attach('image', Buffer.from('não sou uma imagem'), {
        filename: 'x.png',
        contentType: 'image/png',
      });
    expect(res.status).toBe(400);
    expect((await agent.post('/api/admin/banner/image')).status).toBe(400); // sem arquivo
  });

  it('o link só pode ser uma página da própria loja', async () => {
    const agent = await admin();
    for (const link of [
      'https://site-falso.com',
      '//site-falso.com',
      '/\\site-falso.com',
      'javascript:alert(1)',
      'produtos',
      '/produtos com espaço',
    ]) {
      const res = await agent.put('/api/admin/banner').send({ ...texts, link });
      expect(res.status, link).toBe(400);
      expect(res.body.error.fields.link, link).toBeDefined();
    }
    for (const link of ['/', '/produtos?categoria=colares', '/produto/colar-duplo']) {
      expect((await agent.put('/api/admin/banner').send({ ...texts, link })).status, link).toBe(
        200,
      );
    }
  });

  it('limita o tamanho dos textos', async () => {
    const agent = await admin();
    const res = await agent.put('/api/admin/banner').send({ ...texts, title: 'a'.repeat(61) });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.title).toBeDefined();
  });
});

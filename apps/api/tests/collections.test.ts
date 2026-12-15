import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { resolvePageMeta } from '../src/page-meta.js';
import { listSitemapEntries } from '../src/seo.js';
import { loggedAgent, prisma, resetDatabase } from './helpers.js';

let categoryId: string;

const admin = async () => (await loggedAgent('admin@exemplo.com', 'ADMIN')).agent;

const productPayload = (name: string, collectionIds: string[] = []) => ({
  name,
  description: 'Peça linda.',
  priceCents: 3000,
  categoryId,
  collectionIds,
  variants: [{ color: 'Dourado', stock: 3 }],
});

const shopSlugs = async (query: string) =>
  ((await request(app).get(`/api/products?${query}`)).body.items as { slug: string }[])
    .map((p) => p.slug)
    .sort();

beforeEach(async () => {
  await resetDatabase();
  categoryId = (await prisma.category.create({ data: { name: 'Colares', slug: 'colares' } })).id;
});
afterAll(() => prisma.$disconnect());

describe('coleções', () => {
  it('só o admin cria e edita coleções', async () => {
    expect((await request(app).get('/api/admin/collections')).status).toBe(401);
    const { agent } = await loggedAgent('cliente@exemplo.com');
    expect((await agent.post('/api/admin/collections').send({ name: 'Natal' })).status).toBe(403);
  });

  it('cria, não deixa repetir o nome (nem com acento diferente) e renomeia o slug', async () => {
    const agent = await admin();
    const created = await agent.post('/api/admin/collections').send({ name: 'Dia das Mães' });
    expect(created.status).toBe(201);
    expect(created.body.collection).toMatchObject({
      name: 'Dia das Mães',
      slug: 'dia-das-maes',
      isActive: true,
      productCount: 0,
    });

    const repeated = await agent.post('/api/admin/collections').send({ name: 'dia das maes' });
    expect(repeated.status).toBe(409);
    expect(repeated.body.error.fields.name).toBeDefined();

    const renamed = await agent
      .put(`/api/admin/collections/${created.body.collection.id}`)
      .send({ name: 'Mães 2027', isActive: false });
    expect(renamed.body.collection).toMatchObject({ slug: 'maes-2027', isActive: false });
  });

  it('produto entra em várias coleções e a vitrine filtra por ?collection=', async () => {
    const agent = await admin();
    const natal = (await agent.post('/api/admin/collections').send({ name: 'Natal' })).body
      .collection;
    const maes = (await agent.post('/api/admin/collections').send({ name: 'Mães' })).body
      .collection;

    const colar = await agent
      .post('/api/admin/products')
      .send(productPayload('Colar Estrela', [natal.id, maes.id, natal.id]));
    expect(colar.status).toBe(201);
    expect([...colar.body.product.collectionIds].sort()).toEqual([natal.id, maes.id].sort());
    await agent.post('/api/admin/products').send(productPayload('Colar Lua', [natal.id]));
    await agent.post('/api/admin/products').send(productPayload('Colar Sol'));

    expect(await shopSlugs('collection=natal')).toEqual(['colar-estrela', 'colar-lua']);
    expect(await shopSlugs('collection=maes')).toEqual(['colar-estrela']);
    // Filtro junto com a categoria continua funcionando
    expect(await shopSlugs('collection=maes&category=colares')).toEqual(['colar-estrela']);

    const list = (await request(app).get('/api/collections')).body.collections;
    expect(
      list.map((c: { slug: string; productCount: number }) => [c.slug, c.productCount]),
    ).toEqual([
      ['maes', 1],
      ['natal', 2],
    ]);

    // Editar o produto tira das coleções desmarcadas
    const edited = await agent
      .put(`/api/admin/products/${colar.body.product.id}`)
      .send(productPayload('Colar Estrela', [maes.id]));
    expect(edited.status).toBe(200);
    expect(edited.body.product.collectionIds).toEqual([maes.id]);
    expect(await shopSlugs('collection=natal')).toEqual(['colar-lua']);
  });

  it('desligar a coleção esconde da loja, mas os produtos continuam marcados', async () => {
    const agent = await admin();
    const natal = (await agent.post('/api/admin/collections').send({ name: 'Natal' })).body
      .collection;
    await agent.post('/api/admin/products').send(productPayload('Colar Lua', [natal.id]));

    await agent.put(`/api/admin/collections/${natal.id}`).send({ name: 'Natal', isActive: false });
    expect(await shopSlugs('collection=natal')).toEqual([]);
    expect((await request(app).get('/api/collections')).body.collections).toEqual([]);
    // O produto segue na loja normalmente
    expect(await shopSlugs('')).toEqual(['colar-lua']);

    const adminList = (await agent.get('/api/admin/collections')).body.collections;
    expect(adminList[0]).toMatchObject({ isActive: false, productCount: 1 });

    await agent.put(`/api/admin/collections/${natal.id}`).send({ name: 'Natal', isActive: true });
    expect(await shopSlugs('collection=natal')).toEqual(['colar-lua']);
  });

  it('excluir a coleção não apaga nenhum produto', async () => {
    const agent = await admin();
    const natal = (await agent.post('/api/admin/collections').send({ name: 'Natal' })).body
      .collection;
    const colar = await agent
      .post('/api/admin/products')
      .send(productPayload('Colar Lua', [natal.id]));

    expect((await agent.delete(`/api/admin/collections/${natal.id}`)).status).toBe(204);
    expect((await agent.delete(`/api/admin/collections/${natal.id}`)).status).toBe(404);

    const product = await agent.get(`/api/admin/products/${colar.body.product.id}`);
    expect(product.status).toBe(200);
    expect(product.body.product.collectionIds).toEqual([]);
  });

  it('recusa produto com coleção que não existe', async () => {
    const agent = await admin();
    const res = await agent
      .post('/api/admin/products')
      .send(productPayload('Colar Lua', ['00000000-0000-4000-8000-000000000000']));
    expect(res.status).toBe(400);
    expect(res.body.error.fields.collectionIds).toBeDefined();
    expect(await prisma.product.count()).toBe(0);
  });

  it('prévia do link e sitemap usam só coleções ligadas com produtos', async () => {
    const agent = await admin();
    const natal = (await agent.post('/api/admin/collections').send({ name: 'Natal' })).body
      .collection;
    await agent.post('/api/admin/collections').send({ name: 'Vazia' });
    await agent.post('/api/admin/products').send(productPayload('Colar Lua', [natal.id]));

    const origin = 'https://loja.exemplo.com';
    const meta = await resolvePageMeta('/produtos', new URLSearchParams('colecao=natal'), origin);
    expect(meta.title).toMatch(/^Natal \|/);
    expect(meta.url).toBe(`${origin}/produtos?colecao=natal`);

    const paths = (await listSitemapEntries()).map((e) => e.path);
    expect(paths).toContain('/produtos?colecao=natal');
    expect(paths).not.toContain('/produtos?colecao=vazia');

    await agent.put(`/api/admin/collections/${natal.id}`).send({ name: 'Natal', isActive: false });
    expect(
      (await resolvePageMeta('/produtos', new URLSearchParams('colecao=natal'), origin)).title,
    ).toMatch(/^Produtos/);
    expect((await listSitemapEntries()).map((e) => e.path)).not.toContain(
      '/produtos?colecao=natal',
    );
  });
});

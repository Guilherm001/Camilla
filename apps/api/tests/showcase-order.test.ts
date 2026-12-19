import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { loggedAgent, prisma, resetDatabase } from './helpers.js';

// A vendedora escolhe a ordem das categorias e dos destaques da página inicial.

beforeEach(() => resetDatabase());
afterAll(() => prisma.$disconnect());

const admin = () => loggedAgent('admin@exemplo.com', 'ADMIN').then((r) => r.agent);

async function product(name: string, categoryId: string, featured = true) {
  return prisma.product.create({
    data: {
      name,
      slug: name.toLowerCase(),
      description: 'Peça.',
      priceCents: 4990,
      salePriceCents: 4990,
      categoryId,
      isFeatured: featured,
      variants: { create: { sku: name.toUpperCase(), stock: 5 } },
    },
  });
}

describe('ordem das categorias', () => {
  it('categoria nova vai para o fim; a ordem salva vale na loja e no painel', async () => {
    const agent = await admin();
    const names = ['Brincos', 'Anéis', 'Colares'];
    const ids: string[] = [];
    for (const name of names) {
      const res = await agent.post('/api/admin/categories').send({ name });
      ids.push(res.body.category.id);
      await product(`Peca${ids.length}`, res.body.category.id, false);
    }
    // Sem mexer: na ordem em que foram criadas
    const before = await agent.get('/api/admin/categories');
    expect(before.body.categories.map((c: { name: string }) => c.name)).toEqual(names);

    const [brincos, aneis, colares] = ids;
    const res = await agent
      .put('/api/admin/categories/order')
      .send({ ids: [colares, brincos, aneis] });
    expect(res.status).toBe(200);
    expect(res.body.categories.map((c: { name: string }) => c.name)).toEqual([
      'Colares',
      'Brincos',
      'Anéis',
    ]);

    const store = await request(app).get('/api/categories');
    expect(store.body.categories.map((c: { name: string }) => c.name)).toEqual([
      'Colares',
      'Brincos',
      'Anéis',
    ]);
  });

  it('lista incompleta, repetida ou só para admin', async () => {
    const agent = await admin();
    const a = (await agent.post('/api/admin/categories').send({ name: 'Anéis' })).body.category.id;
    const b = (await agent.post('/api/admin/categories').send({ name: 'Brincos' })).body.category
      .id;

    expect((await agent.put('/api/admin/categories/order').send({ ids: [a] })).status).toBe(409);
    expect((await agent.put('/api/admin/categories/order').send({ ids: [a, a] })).status).toBe(400);
    expect((await agent.put('/api/admin/categories/order').send({ ids: [] })).status).toBe(400);
    expect(
      (
        await request(app)
          .put('/api/admin/categories/order')
          .send({ ids: [b, a] })
      ).status,
    ).toBe(401);
    const { agent: customer } = await loggedAgent('cliente@exemplo.com');
    expect((await customer.put('/api/admin/categories/order').send({ ids: [b, a] })).status).toBe(
      403,
    );
  });
});

describe('ordem dos destaques', () => {
  it('a página inicial segue a ordem escolhida; destaque novo entra no fim', async () => {
    const category = await prisma.category.create({ data: { name: 'Anéis', slug: 'aneis' } });
    const a = await product('Alfa', category.id);
    const b = await product('Beta', category.id);
    const c = await product('Gama', category.id);
    await product('Comum', category.id, false);
    const agent = await admin();

    const list = await agent.get('/api/admin/highlights');
    expect(list.status).toBe(200);
    expect(list.body.products).toHaveLength(3);
    expect(list.body.products[0]).toMatchObject({ isActive: true, inStock: true });

    const res = await agent.put('/api/admin/highlights/order').send({ ids: [b.id, c.id, a.id] });
    expect(res.status).toBe(200);
    expect(res.body.products.map((p: { name: string }) => p.name)).toEqual([
      'Beta',
      'Gama',
      'Alfa',
    ]);

    const home = async () =>
      (await request(app).get('/api/home')).body.highlights.products.map(
        (p: { name: string }) => p.name,
      );
    expect(await home()).toEqual(['Beta', 'Gama', 'Alfa']);

    // Marcou outro como destaque: aparece depois dos organizados
    await product('Delta', category.id);
    expect(await home()).toEqual(['Beta', 'Gama', 'Alfa', 'Delta']);

    // Lista que não bate com os destaques de agora: recusa
    const stale = await agent.put('/api/admin/highlights/order').send({ ids: [a.id, b.id, c.id] });
    expect(stale.status).toBe(409);
  });

  it('tirar dos destaques apaga o lugar na fila', async () => {
    const category = await prisma.category.create({ data: { name: 'Anéis', slug: 'aneis' } });
    const a = await product('Alfa', category.id);
    const agent = await admin();
    await agent.put('/api/admin/highlights/order').send({ ids: [a.id] });
    expect((await prisma.product.findUniqueOrThrow({ where: { id: a.id } })).featuredPosition).toBe(
      1,
    );

    const detail = (await agent.get(`/api/admin/products/${a.id}`)).body.product;
    const body = {
      name: detail.name,
      description: detail.description,
      priceCents: detail.priceCents,
      promoPriceCents: detail.promoPriceCents,
      isActive: detail.isActive,
      isFeatured: false,
      categoryId: detail.categoryId,
      collectionIds: [],
      weightGrams: detail.weightGrams,
      variants: detail.variants.map((v: Record<string, unknown>) => ({
        id: v.id,
        sku: v.sku,
        color: v.color,
        size: v.size,
        model: v.model,
        stock: v.stock,
        isActive: v.isActive,
      })),
    };
    const res = await agent.put(`/api/admin/products/${a.id}`).send(body);
    expect(res.status).toBe(200);
    expect(
      (await prisma.product.findUniqueOrThrow({ where: { id: a.id } })).featuredPosition,
    ).toBeNull();
  });
});

describe('novidades', () => {
  const ids = (list: { id: string }[]) => list.map((p) => p.id);

  it('peça nova entra no topo; a vendedora tira, põe e ordena', async () => {
    const category = await prisma.category.create({ data: { name: 'Anéis', slug: 'aneis' } });
    const agent = await admin();
    const create = (name: string) =>
      agent.post('/api/admin/products').send({
        name,
        description: 'Peça.',
        priceCents: 4990,
        promoPriceCents: null,
        categoryId: category.id,
        isActive: true,
        variants: [{ color: 'Dourado', stock: 5 }],
      });
    const a = (await create('Alfa')).body.product;
    const b = (await create('Beta')).body.product;
    const c = (await create('Gama')).body.product;

    // Sem mexer: a mais nova primeiro
    let home = (await request(app).get('/api/home')).body;
    expect(ids(home.newArrivals)).toEqual([c.id, b.id, a.id]);
    expect(home.hasProducts).toBe(true);

    // Tira a Beta (esgotou) e põe a Alfa na frente
    const res = await agent.put('/api/admin/new-arrivals').send({ ids: [a.id, c.id] });
    expect(res.status).toBe(200);
    expect(ids(res.body.products)).toEqual([a.id, c.id]);
    home = (await request(app).get('/api/home')).body;
    expect(ids(home.newArrivals)).toEqual([a.id, c.id]);

    // Peça cadastrada depois continua entrando no topo
    const d = (await create('Delta')).body.product;
    home = (await request(app).get('/api/home')).body;
    expect(ids(home.newArrivals)).toEqual([d.id, a.id, c.id]);

    // Põe a Beta de volta, no fim
    await agent.put('/api/admin/new-arrivals').send({ ids: [d.id, a.id, c.id, b.id] });
    const panel = await agent.get('/api/admin/new-arrivals');
    expect(ids(panel.body.products)).toEqual([d.id, a.id, c.id, b.id]);

    // Lista vazia: a seção some, mas a loja ainda tem peças
    await agent.put('/api/admin/new-arrivals').send({ ids: [] });
    home = (await request(app).get('/api/home')).body;
    expect(home.newArrivals).toEqual([]);
    expect(home.hasProducts).toBe(true);
  });

  it('desativada fica na lista do painel, mas some da loja; e só para admin', async () => {
    const category = await prisma.category.create({ data: { name: 'Anéis', slug: 'aneis' } });
    const a = await product('Alfa', category.id, false);
    const b = await product('Beta', category.id, false);
    await prisma.product.update({ where: { id: b.id }, data: { isActive: false } });
    const agent = await admin();

    await agent.put('/api/admin/new-arrivals').send({ ids: [b.id, a.id] });
    expect(ids((await request(app).get('/api/home')).body.newArrivals)).toEqual([a.id]);
    const panel = (await agent.get('/api/admin/new-arrivals')).body.products;
    expect(panel.map((p: { isActive: boolean }) => p.isActive)).toEqual([false, true]);

    // Repetida, inexistente ou sem ser admin
    expect((await agent.put('/api/admin/new-arrivals').send({ ids: [a.id, a.id] })).status).toBe(
      400,
    );
    const ghost = '00000000-0000-4000-8000-000000000000';
    expect((await agent.put('/api/admin/new-arrivals').send({ ids: [ghost] })).status).toBe(400);
    const customer = (await loggedAgent('maria@exemplo.com')).agent;
    expect((await customer.put('/api/admin/new-arrivals').send({ ids: [] })).status).toBe(403);
  });
});

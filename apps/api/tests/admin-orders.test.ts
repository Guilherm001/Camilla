import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { OrderStatus } from '@loja/shared';
import { app } from '../src/app.js';
import { createUser, loggedAgent, prisma, resetDatabase } from './helpers.js';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

const asAdmin = async () => (await loggedAgent('admin@exemplo.com', 'ADMIN')).agent;

async function createProduct() {
  const category = await prisma.category.create({ data: { name: 'Anéis', slug: 'aneis' } });
  return prisma.product.create({
    data: {
      name: 'Anel Solitário',
      slug: 'anel-solitario',
      description: 'Anel com zircônia.',
      priceCents: 4990,
      salePriceCents: 4990,
      categoryId: category.id,
      variants: { create: { sku: 'ANE-SOL-DOUR', color: 'Dourado', stock: 5 } },
    },
    include: { variants: true },
  });
}

/** Grava um pedido direto no banco (o fluxo de compra já é testado em orders.test.ts). */
async function createOrder(
  product: Awaited<ReturnType<typeof createProduct>>,
  customer: { name: string; email: string },
  status: OrderStatus = 'AWAITING_PAYMENT',
) {
  const user = await createUser({ email: customer.email });
  return prisma.order.create({
    data: {
      userId: user.id,
      status,
      subtotalCents: 4990,
      shippingCents: 1500,
      totalCents: 6490,
      customerName: customer.name,
      customerEmail: customer.email,
      customerCpf: '52998224725',
      shipCep: '01310100',
      shipStreet: 'Avenida Paulista',
      shipNumber: '1000',
      shipDistrict: 'Bela Vista',
      shipCity: 'São Paulo',
      shipState: 'SP',
      items: {
        create: {
          productId: product.id,
          variantId: product.variants[0]!.id,
          productName: product.name,
          variantLabel: 'Dourado',
          sku: 'ANE-SOL-DOUR',
          unitPriceCents: 4990,
          quantity: 1,
          totalCents: 4990,
        },
      },
    },
  });
}

describe('GET /api/admin/orders', () => {
  it('exige login de admin', async () => {
    expect((await request(app).get('/api/admin/orders')).status).toBe(401);

    const { agent } = await loggedAgent('cliente@exemplo.com');
    expect((await agent.get('/api/admin/orders')).status).toBe(403);
    expect((await agent.get('/api/admin/orders/1001')).status).toBe(403);
  });

  it('lista os pedidos de todas as clientes, do mais novo para o mais antigo', async () => {
    const product = await createProduct();
    const first = await createOrder(product, { name: 'Maria Silva', email: 'maria@exemplo.com' });
    const second = await createOrder(product, { name: 'Joana Souza', email: 'joana@exemplo.com' });

    const res = await (await asAdmin()).get('/api/admin/orders');

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.items.map((o: { number: number }) => o.number)).toEqual([
      second.number,
      first.number,
    ]);
    expect(res.body.items[0]).toMatchObject({
      customerName: 'Joana Souza',
      customerEmail: 'joana@exemplo.com',
      status: 'AWAITING_PAYMENT',
      itemCount: 1,
      totalCents: 6490,
    });
    // A lista não carrega CPF nem endereço
    expect(JSON.stringify(res.body)).not.toContain('52998224725');
    expect(res.body.items[0]).not.toHaveProperty('customerCpf');
  });

  it('busca pelo número (com ou sem #), pelo nome e pelo e-mail', async () => {
    const product = await createProduct();
    const maria = await createOrder(product, { name: 'Maria Silva', email: 'maria@exemplo.com' });
    await createOrder(product, { name: 'Joana Souza', email: 'joana@exemplo.com' });
    const admin = await asAdmin();
    const numbers = async (search: string) =>
      (await admin.get('/api/admin/orders').query({ search })).body.items.map(
        (o: { number: number }) => o.number,
      );

    expect(await numbers(String(maria.number))).toEqual([maria.number]);
    expect(await numbers(`#${maria.number}`)).toEqual([maria.number]);
    expect(await numbers('maria')).toEqual([maria.number]);
    expect(await numbers('MARIA@EXEMPLO')).toEqual([maria.number]);
    expect(await numbers('ninguém')).toEqual([]);
  });

  it('filtra pela situação; situação desconhecida é ignorada', async () => {
    const product = await createProduct();
    await createOrder(product, { name: 'Maria', email: 'maria@exemplo.com' });
    const paid = await createOrder(product, { name: 'Joana', email: 'joana@exemplo.com' }, 'PAID');
    const admin = await asAdmin();

    const res = await admin.get('/api/admin/orders').query({ status: 'PAID' });
    expect(res.body.items.map((o: { number: number }) => o.number)).toEqual([paid.number]);

    const invalid = await admin.get('/api/admin/orders').query({ status: 'QUALQUER' });
    expect(invalid.status).toBe(200);
    expect(invalid.body.total).toBe(2);
  });
});

describe('GET /api/admin/orders/:number', () => {
  it('mostra o detalhe de qualquer pedido, com o CPF mascarado', async () => {
    const product = await createProduct();
    const order = await createOrder(product, { name: 'Maria Silva', email: 'maria@exemplo.com' });

    const res = await (await asAdmin()).get(`/api/admin/orders/${order.number}`);

    expect(res.status).toBe(200);
    expect(res.body.order).toMatchObject({
      number: order.number,
      customer: { name: 'Maria Silva', cpfMasked: '***.982.247-**' },
      shippingAddress: { street: 'Avenida Paulista', state: 'SP' },
      items: [expect.objectContaining({ productName: 'Anel Solitário', quantity: 1 })],
    });
    expect(JSON.stringify(res.body)).not.toContain('52998224725');
  });

  it('404 para pedido inexistente ou número inválido', async () => {
    const admin = await asAdmin();
    expect((await admin.get('/api/admin/orders/999999')).status).toBe(404);
    expect((await admin.get('/api/admin/orders/abc')).status).toBe(404);
  });
});

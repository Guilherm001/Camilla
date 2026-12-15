import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { OrderStatus } from '@loja/shared';
import { app } from '../src/app.js';
import { createUser, loggedAgent, prisma, resetDatabase } from './helpers.js';

let categoryId: string;

async function product(slug: string, data: { isFeatured?: boolean; isActive?: boolean } = {}) {
  return prisma.product.create({
    data: {
      name: slug,
      slug,
      description: 'Peça linda.',
      priceCents: 2000,
      salePriceCents: 2000,
      categoryId,
      ...data,
      variants: { create: { sku: `SKU-${slug}`, color: 'Dourado', stock: 5 } },
    },
    include: { variants: true },
  });
}

let orderCount = 0;
/** Grava uma venda direto no banco: `quantity` unidades do produto, na situação dada. */
async function sell(
  item: Awaited<ReturnType<typeof product>>,
  quantity: number,
  status: OrderStatus = 'PAID',
) {
  orderCount += 1;
  const user = await createUser({ email: `cliente${orderCount}@exemplo.com` });
  await prisma.order.create({
    data: {
      userId: user.id,
      status,
      subtotalCents: 2000 * quantity,
      shippingCents: 0,
      totalCents: 2000 * quantity,
      customerName: 'Cliente',
      customerEmail: user.email,
      customerCpf: '52998224725',
      shipCep: '01310100',
      shipStreet: 'Avenida Paulista',
      shipNumber: '1000',
      shipDistrict: 'Bela Vista',
      shipCity: 'São Paulo',
      shipState: 'SP',
      items: {
        create: {
          productId: item.id,
          variantId: item.variants[0]!.id,
          productName: item.name,
          sku: item.variants[0]!.sku,
          unitPriceCents: 2000,
          quantity,
          totalCents: 2000 * quantity,
        },
      },
    },
  });
}

const highlights = async () => (await request(app).get('/api/home')).body.highlights;
const slugs = (list: { products: { slug: string }[] }) => list.products.map((p) => p.slug);

beforeEach(async () => {
  await resetDatabase();
  categoryId = (await prisma.category.create({ data: { name: 'Colares', slug: 'colares' } })).id;
});
afterAll(() => prisma.$disconnect());

describe('GET /api/home: fileira de destaques', () => {
  it('loja nova, sem destaques nem vendas: fileira vazia', async () => {
    await product('colar');
    const res = await request(app).get('/api/home');
    expect(res.status).toBe(200);
    expect(res.body.highlights).toEqual({ title: 'Mais vendidos', products: [] });
  });

  it('mostra os marcados como destaque (ativos), no formato do card da vitrine', async () => {
    await product('colar-a', { isFeatured: true });
    await product('colar-b', { isFeatured: true, isActive: false });
    await product('colar-c');

    const list = await highlights();
    expect(list.title).toBe('Destaques');
    expect(slugs(list)).toEqual(['colar-a']);
    expect(list.products[0]).toMatchObject({ name: 'colar-a', priceCents: 2000, inStock: true });
  });

  it('sem destaques: os mais vendidos, só com pedidos pagos', async () => {
    const a = await product('colar-a');
    const b = await product('colar-b');
    const c = await product('colar-c');
    const off = await product('colar-off', { isActive: false });
    await sell(a, 1);
    await sell(b, 2, 'DELIVERED');
    await sell(b, 1, 'SHIPPED');
    await sell(c, 10, 'CANCELED'); // cancelado não conta
    await sell(c, 10, 'AWAITING_PAYMENT'); // ainda não pago também não
    await sell(off, 50); // produto fora da vitrine não aparece

    const list = await highlights();
    expect(list.title).toBe('Mais vendidos');
    expect(slugs(list)).toEqual(['colar-b', 'colar-a']);
  });

  it('marcar um destaque tem prioridade sobre os mais vendidos', async () => {
    const a = await product('colar-a');
    await product('colar-b', { isFeatured: true });
    await sell(a, 5);
    expect(slugs(await highlights())).toEqual(['colar-b']);
  });
});

describe('admin marca o destaque no cadastro do produto', () => {
  it('salva e devolve isFeatured', async () => {
    const { agent } = await loggedAgent('admin@exemplo.com', 'ADMIN');
    const created = await agent.post('/api/admin/products').send({
      name: 'Colar Lua',
      description: 'Colar lindo.',
      priceCents: 3000,
      categoryId,
      isFeatured: true,
      variants: [{ color: 'Dourado', stock: 3 }],
    });
    expect(created.status).toBe(201);
    expect(created.body.product.isFeatured).toBe(true);
    expect(slugs(await highlights())).toEqual([created.body.product.slug]);

    const list = await agent.get('/api/admin/products');
    expect(list.body.items[0].isFeatured).toBe(true);
  });
});

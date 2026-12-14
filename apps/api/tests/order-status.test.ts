import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { cancelExpiredOrders } from '../src/modules/orders/orders.cancel.js';
import { loggedAgent, prisma, resetDatabase } from './helpers.js';

beforeEach(resetDatabase);
afterEach(() => vi.restoreAllMocks());
afterAll(() => prisma.$disconnect());

type Status = 'AWAITING_PAYMENT' | 'PAID' | 'PREPARING' | 'SHIPPED' | 'DELIVERED' | 'CANCELED';

/** Pedido de 2 anéis; o estoque (5) já está descontado, como o checkout faria. */
async function setup(status: Status = 'AWAITING_PAYMENT', preferenceId: string | null = null) {
  const category = await prisma.category.create({ data: { name: 'Anéis', slug: 'aneis' } });
  const product = await prisma.product.create({
    data: {
      name: 'Anel Solitário',
      slug: 'anel-solitario',
      description: 'Anel.',
      priceCents: 4990,
      salePriceCents: 4990,
      categoryId: category.id,
      variants: { create: { sku: 'ANE-SOL-DOUR', color: 'Dourado', stock: 5 } },
    },
    include: { variants: true },
  });
  const variant = product.variants[0]!;
  const { agent: customer, user } = await loggedAgent('maria@exemplo.com');
  const { agent: admin, user: adminUser } = await loggedAgent('admin@exemplo.com', 'ADMIN');
  const order = await prisma.order.create({
    data: {
      userId: user.id,
      status,
      paymentPreferenceId: preferenceId,
      subtotalCents: 9980,
      shippingCents: 1500,
      totalCents: 11480,
      customerName: 'Maria Silva',
      customerEmail: 'maria@exemplo.com',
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
          variantId: variant.id,
          productName: product.name,
          sku: variant.sku,
          unitPriceCents: 4990,
          quantity: 2,
          totalCents: 9980,
        },
      },
    },
  });
  return { order, variant, customer, admin, adminUser };
}

const stockOf = async (id: string) =>
  (await prisma.productVariant.findUniqueOrThrow({ where: { id } })).stock;

const url = (number: number) => `/api/admin/orders/${number}/status`;

describe('PATCH /api/admin/orders/:number/status', () => {
  it('leva o pedido de pago até entregue, com datas, rastreio e histórico', async () => {
    const { order, admin, customer, adminUser } = await setup('PAID');

    let res = await admin.patch(url(order.number)).send({ status: 'PREPARING' });
    expect(res.status).toBe(200);
    expect(res.body.order.status).toBe('PREPARING');

    res = await admin.patch(url(order.number)).send({
      status: 'SHIPPED',
      trackingCode: '  AA123456789BR ',
      note: 'Enviado pelos Correios',
    });
    expect(res.status).toBe(200);
    expect(res.body.order).toMatchObject({ status: 'SHIPPED', trackingCode: 'AA123456789BR' });
    expect(res.body.order.shippedAt).toEqual(expect.any(String));

    res = await admin.patch(url(order.number)).send({ status: 'DELIVERED' });
    expect(res.body.order.status).toBe('DELIVERED');
    expect(res.body.order.deliveredAt).toEqual(expect.any(String));

    // A cliente vê o histórico (sem saber qual admin fez)
    const mine = await customer.get(`/api/orders/${order.number}`);
    expect(mine.body.order.events.map((e: { status: string }) => e.status)).toEqual([
      'PREPARING',
      'SHIPPED',
      'DELIVERED',
    ]);
    expect(mine.body.order.events[1].note).toBe('Enviado pelos Correios');
    expect(JSON.stringify(mine.body)).not.toContain(adminUser.id);

    // No banco, fica registrado quem fez
    const events = await prisma.orderEvent.findMany({ where: { orderId: order.id } });
    expect(events.every((e) => e.actorId === adminUser.id)).toBe(true);
  });

  it('marcar como pago à mão define a data do pagamento e desliga o link do Mercado Pago', async () => {
    const { order, admin } = await setup('AWAITING_PAYMENT', 'pref-123');
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{}', { status: 200 }));

    const res = await admin.patch(url(order.number)).send({ status: 'PAID' });

    expect(res.status).toBe(200);
    const saved = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(saved.paidAt).not.toBeNull();
    expect(String(fetchMock.mock.calls[0]![0])).toContain('/checkout/preferences/pref-123');
  });

  it('recusa mudanças fora da ordem (409) sem alterar nada', async () => {
    const { order, admin } = await setup('AWAITING_PAYMENT');

    for (const status of ['PREPARING', 'SHIPPED', 'DELIVERED', 'AWAITING_PAYMENT']) {
      const res = await admin.patch(url(order.number)).send({ status, trackingCode: 'X1' });
      expect(res.status).toBe(409);
    }
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe(
      'AWAITING_PAYMENT',
    );
    expect(await prisma.orderEvent.count()).toBe(0);
  });

  it('pedido entregue ou cancelado não muda mais', async () => {
    for (const status of ['DELIVERED', 'CANCELED'] as const) {
      await resetDatabase();
      const { order, admin } = await setup(status);
      const res = await admin.patch(url(order.number)).send({ status: 'CANCELED' });
      expect(res.status).toBe(409);
    }
  });

  it('enviar exige o código de rastreio', async () => {
    const { order, admin } = await setup('PREPARING');
    const res = await admin.patch(url(order.number)).send({ status: 'SHIPPED' });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.trackingCode).toBeDefined();
  });

  it('valida os dados enviados', async () => {
    const { order, admin } = await setup('PAID');
    let res = await admin.patch(url(order.number)).send({ status: 'VOANDO' });
    expect(res.status).toBe(400);
    res = await admin.patch(url(order.number)).send({ status: 'PREPARING', note: 'a'.repeat(501) });
    expect(res.status).toBe(400);
    res = await admin.patch(url(999999)).send({ status: 'PREPARING' });
    expect(res.status).toBe(404);
  });

  it.each(['AWAITING_PAYMENT', 'PAID', 'PREPARING'] as const)(
    'cancelar a partir de %s devolve as peças ao estoque',
    async (from) => {
      const { order, variant, admin, adminUser } = await setup(from);

      const res = await admin
        .patch(url(order.number))
        .send({ status: 'CANCELED', note: 'A cliente desistiu' });

      expect(res.status).toBe(200);
      expect(res.body.order.status).toBe('CANCELED');
      expect(await stockOf(variant.id)).toBe(7);
      const event = await prisma.orderEvent.findFirstOrThrow({ where: { orderId: order.id } });
      expect(event).toMatchObject({
        status: 'CANCELED',
        note: 'A cliente desistiu',
        actorId: adminUser.id,
      });
    },
  );

  it('pedido enviado não pode ser cancelado (as peças já saíram)', async () => {
    const { order, variant, admin } = await setup('SHIPPED');
    const res = await admin.patch(url(order.number)).send({ status: 'CANCELED' });
    expect(res.status).toBe(409);
    expect(await stockOf(variant.id)).toBe(5);
  });

  it('dois cancelamentos ao mesmo tempo devolvem o estoque uma vez só', async () => {
    const { order, variant, admin } = await setup('PAID');

    const results = await Promise.all([
      admin.patch(url(order.number)).send({ status: 'CANCELED' }),
      admin.patch(url(order.number)).send({ status: 'CANCELED' }),
      admin.patch(url(order.number)).send({ status: 'CANCELED' }),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect(await stockOf(variant.id)).toBe(7);
    expect(await prisma.orderEvent.count({ where: { orderId: order.id } })).toBe(1);
  });

  it('só admin pode mudar a situação', async () => {
    const { order, customer } = await setup('PAID');
    expect((await customer.patch(url(order.number)).send({ status: 'PREPARING' })).status).toBe(
      403,
    );
    expect((await request(app).patch(url(order.number)).send({ status: 'PREPARING' })).status).toBe(
      401,
    );
  });
});

describe('histórico gerado pelos outros fluxos', () => {
  it('cancelamento automático e cancelamento pela cliente ficam no histórico', async () => {
    const { order } = await setup('AWAITING_PAYMENT');
    await prisma.order.update({ where: { id: order.id }, data: { expiresAt: new Date(0) } });
    expect(await cancelExpiredOrders()).toBe(1);
    const event = await prisma.orderEvent.findFirstOrThrow({ where: { orderId: order.id } });
    expect(event.note).toMatch(/prazo para pagamento/);
    expect(event.actorId).toBeNull();

    await resetDatabase();
    const second = await setup('AWAITING_PAYMENT');
    const res = await second.customer.post(`/api/orders/${second.order.number}/cancel`);
    expect(res.status).toBe(200);
    expect(res.body.order.events).toEqual([
      expect.objectContaining({ status: 'CANCELED', note: 'Cancelado pela cliente.' }),
    ]);
  });
});

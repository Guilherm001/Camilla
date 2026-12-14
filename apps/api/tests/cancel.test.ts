import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import {
  cancelExpiredOrders,
  PENDING_PAYMENT_GRACE_HOURS,
} from '../src/modules/orders/orders.cancel.js';
import { loggedAgent, prisma, resetDatabase } from './helpers.js';

beforeEach(resetDatabase);
afterEach(() => vi.restoreAllMocks());
afterAll(() => prisma.$disconnect());

const HOUR = 60 * 60 * 1000;

/** Anel com estoque 5 (o pedido já "levou" 2, como o checkout faria). */
async function createVariant() {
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
  return { product, variant: product.variants[0]! };
}

type Setup = Awaited<ReturnType<typeof createVariant>>;

async function createOrder(
  { product, variant }: Setup,
  userId: string,
  over: {
    expiresAt?: Date | null;
    status?: 'AWAITING_PAYMENT' | 'PAID';
    preferenceId?: string;
  } = {},
) {
  return prisma.order.create({
    data: {
      userId,
      status: over.status ?? 'AWAITING_PAYMENT',
      expiresAt: over.expiresAt === undefined ? new Date(Date.now() + 24 * HOUR) : over.expiresAt,
      paymentPreferenceId: over.preferenceId ?? null,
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
}

const stockOf = async (id: string) =>
  (await prisma.productVariant.findUniqueOrThrow({ where: { id } })).stock;
const statusOf = async (id: string) =>
  (await prisma.order.findUniqueOrThrow({ where: { id } })).status;

describe('cancelamento automático (pedidos vencidos)', () => {
  it('cancela o pedido vencido e devolve as peças ao estoque', async () => {
    const setup = await createVariant();
    const { user } = await loggedAgent('maria@exemplo.com');
    const expired = await createOrder(setup, user.id, { expiresAt: new Date(Date.now() - HOUR) });
    const valid = await createOrder(setup, user.id);
    const paid = await createOrder(setup, user.id, {
      status: 'PAID',
      expiresAt: new Date(Date.now() - HOUR),
    });
    const noDeadline = await createOrder(setup, user.id, { expiresAt: null });

    expect(await cancelExpiredOrders()).toBe(1);

    const saved = await prisma.order.findUniqueOrThrow({ where: { id: expired.id } });
    expect(saved.status).toBe('CANCELED');
    expect(saved.canceledAt).not.toBeNull();
    expect(await stockOf(setup.variant.id)).toBe(7); // 5 + 2 devolvidas
    expect(await statusOf(valid.id)).toBe('AWAITING_PAYMENT');
    expect(await statusOf(paid.id)).toBe('PAID');
    expect(await statusOf(noDeadline.id)).toBe('AWAITING_PAYMENT');

    // Rodar de novo não devolve o estoque outra vez
    expect(await cancelExpiredOrders()).toBe(0);
    expect(await stockOf(setup.variant.id)).toBe(7);
  });

  it('duas rodadas ao mesmo tempo devolvem o estoque uma vez só', async () => {
    const setup = await createVariant();
    const { user } = await loggedAgent('maria@exemplo.com');
    for (let i = 0; i < 5; i++) {
      await createOrder(setup, user.id, { expiresAt: new Date(Date.now() - HOUR) });
    }

    const [a, b] = await Promise.all([cancelExpiredOrders(), cancelExpiredOrders()]);

    expect(a + b).toBe(5);
    expect(await stockOf(setup.variant.id)).toBe(5 + 5 * 2);
  });

  it('pagamento em análise ganha um tempo extra antes do cancelamento', async () => {
    const setup = await createVariant();
    const { user } = await loggedAgent('maria@exemplo.com');
    const order = await createOrder(setup, user.id, { expiresAt: new Date(Date.now() - HOUR) });
    await prisma.payment.create({
      data: { orderId: order.id, providerPaymentId: '1', status: 'PENDING', amountCents: 11480 },
    });

    expect(await cancelExpiredOrders()).toBe(0);
    expect(await statusOf(order.id)).toBe('AWAITING_PAYMENT');

    // Passado o tempo extra, cancela mesmo assim
    const later = new Date(Date.now() + (PENDING_PAYMENT_GRACE_HOURS + 1) * HOUR);
    expect(await cancelExpiredOrders(later)).toBe(1);
    expect(await statusOf(order.id)).toBe('CANCELED');
  });

  it('variação removida pelo admin: cancela sem quebrar', async () => {
    const setup = await createVariant();
    const { user } = await loggedAgent('maria@exemplo.com');
    const order = await createOrder(setup, user.id, { expiresAt: new Date(Date.now() - HOUR) });
    await prisma.orderItem.updateMany({ where: { orderId: order.id }, data: { variantId: null } });

    expect(await cancelExpiredOrders()).toBe(1);
    expect(await statusOf(order.id)).toBe('CANCELED');
  });

  it('fluxo completo: comprar, deixar vencer e o estoque voltar ao original', async () => {
    const { variant } = await createVariant();
    const { agent, user } = await loggedAgent('maria@exemplo.com');
    await prisma.user.update({ where: { id: user.id }, data: { cpf: '52998224725' } });
    const address = await prisma.address.create({
      data: {
        userId: user.id,
        cep: '01310100',
        street: 'Avenida Paulista',
        number: '1000',
        district: 'Bela Vista',
        city: 'São Paulo',
        state: 'SP',
      },
    });
    const res = await agent.post('/api/orders').send({
      items: [{ variantId: variant.id, quantity: 3 }],
      addressId: address.id,
      expectedTotalCents: 3 * 4990 + 1500,
    });
    expect(res.status).toBe(201);
    expect(await stockOf(variant.id)).toBe(2);

    // 25 horas depois...
    expect(await cancelExpiredOrders(new Date(Date.now() + 25 * HOUR))).toBe(1);
    expect(await stockOf(variant.id)).toBe(5);
  });
});

describe('POST /api/orders/:number/cancel (a cliente cancela)', () => {
  it('exige login e só vale para os próprios pedidos', async () => {
    const setup = await createVariant();
    const { user } = await loggedAgent('maria@exemplo.com');
    const order = await createOrder(setup, user.id);

    expect((await request(app).post(`/api/orders/${order.number}/cancel`)).status).toBe(401);
    const { agent: other } = await loggedAgent('joana@exemplo.com');
    expect((await other.post(`/api/orders/${order.number}/cancel`)).status).toBe(404);
    expect(await statusOf(order.id)).toBe('AWAITING_PAYMENT');
  });

  it('cancela, devolve o estoque e desliga o link de pagamento', async () => {
    const setup = await createVariant();
    const { agent, user } = await loggedAgent('maria@exemplo.com');
    const order = await createOrder(setup, user.id, { preferenceId: 'pref-123' });
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json({ id: 'pref-123' }));

    const res = await agent.post(`/api/orders/${order.number}/cancel`);

    expect(res.status).toBe(200);
    expect(res.body.order.status).toBe('CANCELED');
    expect(res.body.order.canceledAt).not.toBeNull();
    expect(await stockOf(setup.variant.id)).toBe(7);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe('https://api.mercadopago.com/checkout/preferences/pref-123');
    expect(init?.method).toBe('PUT');

    // Cancelar de novo: recusado, e o estoque não volta duas vezes
    expect((await agent.post(`/api/orders/${order.number}/cancel`)).status).toBe(409);
    expect(await stockOf(setup.variant.id)).toBe(7);
  });

  it('se o Mercado Pago falhar ao desligar o link, o cancelamento vale mesmo assim', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const setup = await createVariant();
    const { agent, user } = await loggedAgent('maria@exemplo.com');
    const order = await createOrder(setup, user.id, { preferenceId: 'pref-123' });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('erro', { status: 500 }));

    const res = await agent.post(`/api/orders/${order.number}/cancel`);
    expect(res.status).toBe(200);
    expect(await statusOf(order.id)).toBe('CANCELED');
  });

  it('pedido pago ou com pagamento em análise não pode ser cancelado pela cliente', async () => {
    const setup = await createVariant();
    const { agent, user } = await loggedAgent('maria@exemplo.com');
    const paid = await createOrder(setup, user.id, { status: 'PAID' });
    const inReview = await createOrder(setup, user.id);
    await prisma.payment.create({
      data: { orderId: inReview.id, providerPaymentId: '1', status: 'PENDING', amountCents: 11480 },
    });

    const res1 = await agent.post(`/api/orders/${paid.number}/cancel`);
    expect(res1.status).toBe(409);
    const res2 = await agent.post(`/api/orders/${inReview.number}/cancel`);
    expect(res2.status).toBe(409);
    expect(res2.body.error.message).toContain('em análise');
    expect(await stockOf(setup.variant.id)).toBe(5);
  });
});

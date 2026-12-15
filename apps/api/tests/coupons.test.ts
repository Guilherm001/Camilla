import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { CouponInput } from '@loja/shared';
import { app } from '../src/app.js';
import {
  discountFor,
  endOfDay,
  evaluateCoupon,
  startOfDay,
  toDay,
  type CouponRules,
} from '../src/modules/coupons/coupons.rules.js';
import { paymentItems } from '../src/modules/payments/payments.service.js';
import { loggedAgent, prisma, resetDatabase } from './helpers.js';

const SHIPPING = 1500; // frete fixo da loja nos testes
const VALID_CPF = '52998224725';

// ---------------------------------------------------------------------------
// Regras (sem banco)
// ---------------------------------------------------------------------------

const rules = (data: Partial<CouponRules> = {}): CouponRules => ({
  type: 'PERCENT',
  value: 10,
  minSubtotalCents: null,
  startsAt: null,
  endsAt: null,
  maxUses: null,
  onePerCustomer: true,
  isActive: true,
  ...data,
});
const noUse = { total: 0, byCustomer: 0 };

describe('regras do cupom', () => {
  it('calcula o desconto arredondando para baixo e sem zerar as peças', () => {
    expect(discountFor('PERCENT', 10, 4990)).toBe(499);
    expect(discountFor('PERCENT', 15, 999)).toBe(149); // 149,85 -> 149
    expect(discountFor('FIXED', 1500, 4990)).toBe(1500);
    // R$ 50 de desconto numa compra de R$ 30: as peças ficam em R$ 1,00
    expect(discountFor('FIXED', 5000, 3000)).toBe(2900);
  });

  it('explica cada recusa', () => {
    const now = new Date('2026-12-15T12:00:00-03:00');
    const check = (data: Partial<CouponRules>, usage = noUse, subtotalCents = 5000) =>
      evaluateCoupon(rules(data), { subtotalCents, usage, now });

    expect(evaluateCoupon(null, { subtotalCents: 5000, usage: noUse })).toEqual({
      ok: false,
      message: 'Cupom inválido',
    });
    expect(check({ isActive: false })).toMatchObject({ message: 'Cupom inválido' });
    expect(check({ startsAt: startOfDay('2026-12-16') })).toMatchObject({
      message: 'Este cupom ainda não começou a valer',
    });
    expect(check({ endsAt: endOfDay('2026-12-14') })).toMatchObject({
      message: 'Este cupom expirou',
    });
    expect(check({ maxUses: 3 }, { total: 3, byCustomer: 0 })).toMatchObject({
      message: 'Este cupom já esgotou',
    });
    expect(check({}, { total: 1, byCustomer: 1 })).toMatchObject({
      message: 'Você já usou este cupom',
    });
    expect(check({ onePerCustomer: false }, { total: 1, byCustomer: 1 })).toEqual({
      ok: true,
      discountCents: 500,
    });
    expect(check({ minSubtotalCents: 10000 })).toMatchObject({
      message: expect.stringContaining('a partir de R$'),
    });
    // O último dia vale inteiro (até 23:59 de Brasília)
    expect(check({ endsAt: endOfDay('2026-12-15') })).toEqual({ ok: true, discountCents: 500 });
  });

  it('datas no horário de Brasília', () => {
    expect(startOfDay('2026-12-01')!.toISOString()).toBe('2026-12-01T03:00:00.000Z');
    expect(endOfDay('2026-12-25')!.toISOString()).toBe('2026-12-26T02:59:59.999Z');
    expect(toDay(endOfDay('2026-12-25'))).toBe('2026-12-25');
    expect(toDay(null)).toBeNull();
  });

  it('pagamento com cupom vai numa linha só, com o valor já descontado', () => {
    const items = [
      {
        sku: 'A',
        productName: 'Anel',
        variantLabel: null,
        quantity: 2,
        unitPriceCents: 4990,
        imageUrl: null,
      },
    ];
    expect(
      paymentItems({
        number: 1001,
        subtotalCents: 9980,
        discountCents: 998,
        couponCode: 'NATAL10',
        items,
      }),
    ).toEqual([
      {
        id: 'pedido-1001',
        title: 'Pedido #1001 (2 peças, cupom NATAL10)',
        quantity: 1,
        unitPriceCents: 8982,
      },
    ]);
    expect(
      paymentItems({
        number: 1001,
        subtotalCents: 9980,
        discountCents: 0,
        couponCode: null,
        items,
      }),
    ).toEqual([{ id: 'A', title: 'Anel', quantity: 2, unitPriceCents: 4990 }]);
  });
});

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

let variantId: string;

beforeEach(async () => {
  await resetDatabase();
  const category = await prisma.category.create({ data: { name: 'Anéis', slug: 'aneis' } });
  const product = await prisma.product.create({
    data: {
      name: 'Anel Solitário',
      slug: 'anel-solitario',
      description: 'Anel com zircônia.',
      priceCents: 4990,
      salePriceCents: 4990,
      categoryId: category.id,
      variants: { create: { sku: 'ANE-SOL', color: 'Dourado', stock: 10 } },
    },
    include: { variants: true },
  });
  variantId = product.variants[0]!.id;
});
afterAll(() => prisma.$disconnect());

const admin = async () => (await loggedAgent('admin@exemplo.com', 'ADMIN')).agent;

const natal: CouponInput = {
  code: 'natal10',
  type: 'PERCENT',
  value: 10,
  note: 'Campanha de Natal',
};

async function customer(email: string) {
  const { agent, user } = await loggedAgent(email);
  await prisma.user.update({
    where: { id: user.id },
    data: { cpf: email.startsWith('ana') ? VALID_CPF : '11144477735' },
  });
  const address = await prisma.address.create({
    data: {
      userId: user.id,
      cep: '01310100',
      street: 'Avenida Paulista',
      number: '1000',
      district: 'Bela Vista',
      city: 'São Paulo',
      state: 'SP',
      isDefault: true,
    },
  });
  return { agent, user, addressId: address.id };
}

const items = (quantity = 1) => [{ variantId, quantity }];

describe('painel: cupons', () => {
  it('só o admin mexe nos cupons', async () => {
    expect((await request(app).get('/api/admin/coupons')).status).toBe(401);
    const { agent } = await loggedAgent('cliente@exemplo.com');
    expect((await agent.post('/api/admin/coupons').send(natal)).status).toBe(403);
  });

  it('cria em maiúsculas, recusa código repetido e valida os campos', async () => {
    const agent = await admin();
    const created = await agent.post('/api/admin/coupons').send({ ...natal, endsOn: '2026-12-25' });
    expect(created.status).toBe(201);
    expect(created.body.coupon).toMatchObject({
      code: 'NATAL10',
      type: 'PERCENT',
      value: 10,
      endsOn: '2026-12-25',
      startsOn: null,
      onePerCustomer: true,
      isActive: true,
      usedCount: 0,
    });

    const repeated = await agent.post('/api/admin/coupons').send({ ...natal, code: 'Natal10' });
    expect(repeated.status).toBe(409);
    expect(repeated.body.error.fields.code).toBeDefined();

    const invalid = await agent.post('/api/admin/coupons').send({
      code: 'MÃE 10',
      type: 'PERCENT',
      value: 95,
      startsOn: '2026-12-10',
      endsOn: '2026-12-01',
    });
    expect(invalid.status).toBe(400);
    expect(Object.keys(invalid.body.error.fields).sort()).toEqual(['code', 'endsOn', 'value']);
  });

  it('edita e exclui (cupom já usado não pode ser excluído)', async () => {
    const agent = await admin();
    const { id } = (await agent.post('/api/admin/coupons').send(natal)).body.coupon;
    const edited = await agent
      .put(`/api/admin/coupons/${id}`)
      .send({ ...natal, type: 'FIXED', value: 1500, isActive: false });
    expect(edited.body.coupon).toMatchObject({ type: 'FIXED', value: 1500, isActive: false });

    await agent.put(`/api/admin/coupons/${id}`).send(natal);
    const { agent: client, addressId } = await customer('ana@exemplo.com');
    await client.post('/api/orders').send({
      items: items(),
      addressId,
      couponCode: 'NATAL10',
      expectedTotalCents: 4990 - 499 + SHIPPING,
    });
    const used = await agent.delete(`/api/admin/coupons/${id}`);
    expect(used.status).toBe(409);
    expect((await agent.get('/api/admin/coupons')).body.coupons[0].usedCount).toBe(1);

    const other = (await agent.post('/api/admin/coupons').send({ ...natal, code: 'SOBRA' })).body
      .coupon;
    expect((await agent.delete(`/api/admin/coupons/${other.id}`)).status).toBe(204);
  });
});

describe('cliente: usar o cupom', () => {
  it('confere o cupom (precisa de login) e mostra o desconto', async () => {
    await (await admin()).post('/api/admin/coupons').send(natal);
    expect(
      (await request(app).post('/api/coupons/check').send({ code: 'NATAL10', items: items() }))
        .status,
    ).toBe(401);

    const { agent } = await customer('ana@exemplo.com');
    const ok = await agent.post('/api/coupons/check').send({ code: ' natal10 ', items: items(2) });
    expect(ok.status).toBe(200);
    expect(ok.body.coupon).toEqual({
      code: 'NATAL10',
      discountCents: 998,
      description: '10% de desconto nas peças',
    });

    const wrong = await agent
      .post('/api/coupons/check')
      .send({ code: 'NAOEXISTE', items: items() });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.fields.couponCode).toEqual(['Cupom inválido']);
  });

  it('pedido com cupom guarda o desconto e o total certo', async () => {
    await (await admin()).post('/api/admin/coupons').send(natal);
    const { agent, addressId } = await customer('ana@exemplo.com');

    const res = await agent.post('/api/orders').send({
      items: items(2),
      addressId,
      couponCode: 'natal10',
      expectedTotalCents: 9980 - 998 + SHIPPING,
    });
    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({
      subtotalCents: 9980,
      couponCode: 'NATAL10',
      discountCents: 998,
      shippingCents: SHIPPING,
      totalCents: 9980 - 998 + SHIPPING,
    });
  });

  it('total diferente do que a cliente viu: recusa (e não baixa estoque)', async () => {
    await (await admin()).post('/api/admin/coupons').send(natal);
    const { agent, addressId } = await customer('ana@exemplo.com');
    const res = await agent.post('/api/orders').send({
      items: items(),
      addressId,
      couponCode: 'NATAL10',
      expectedTotalCents: 4990 + SHIPPING, // sem o desconto
    });
    expect(res.status).toBe(409);
    expect(await prisma.order.count()).toBe(0);
    expect(
      (await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } })).stock,
    ).toBe(10);
  });

  it('uma vez por cliente; cancelado libera de novo; limite total', async () => {
    await (await admin()).post('/api/admin/coupons').send({ ...natal, maxUses: 2 });
    const ana = await customer('ana@exemplo.com');
    const order = (body: object) => ({
      items: items(),
      couponCode: 'NATAL10',
      expectedTotalCents: 4990 - 499 + SHIPPING,
      ...body,
    });

    const first = await ana.agent.post('/api/orders').send(order({ addressId: ana.addressId }));
    expect(first.status).toBe(201);
    const again = await ana.agent.post('/api/orders').send(order({ addressId: ana.addressId }));
    expect(again.status).toBe(400);
    expect(again.body.error.fields.couponCode).toEqual(['Você já usou este cupom']);

    // Pedido cancelado não conta como uso
    await prisma.order.update({ where: { id: first.body.order.id }, data: { status: 'CANCELED' } });
    expect(
      (await ana.agent.post('/api/orders').send(order({ addressId: ana.addressId }))).status,
    ).toBe(201);

    const bia = await customer('bia@exemplo.com');
    expect(
      (await bia.agent.post('/api/orders').send(order({ addressId: bia.addressId }))).status,
    ).toBe(201);

    // 2 usos válidos (Ana + Bia): esgotou
    const carla = await loggedAgent('carla@exemplo.com');
    const check = await carla.agent
      .post('/api/coupons/check')
      .send({ code: 'NATAL10', items: items() });
    expect(check.body.error.fields.couponCode).toEqual(['Este cupom já esgotou']);
  });

  it('dois pedidos ao mesmo tempo não passam do limite', async () => {
    await (
      await admin()
    )
      .post('/api/admin/coupons')
      .send({ ...natal, maxUses: 1, onePerCustomer: false });
    const ana = await customer('ana@exemplo.com');
    const bia = await customer('bia@exemplo.com');
    const body = (addressId: string) => ({
      items: items(),
      addressId,
      couponCode: 'NATAL10',
      expectedTotalCents: 4990 - 499 + SHIPPING,
    });
    const results = await Promise.all([
      ana.agent.post('/api/orders').send(body(ana.addressId)),
      bia.agent.post('/api/orders').send(body(bia.addressId)),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 400]);
    expect(await prisma.order.count({ where: { couponCode: 'NATAL10' } })).toBe(1);
  });

  it('frete do motoboy informado depois mantém o desconto no total', async () => {
    const adminAgent = await admin();
    await adminAgent.post('/api/admin/coupons').send(natal);
    const { agent, addressId } = await customer('ana@exemplo.com');
    const created = await agent.post('/api/orders').send({
      items: items(2),
      addressId,
      couponCode: 'NATAL10',
      expectedTotalCents: 9980 - 998 + SHIPPING,
    });
    // Simula um pedido de motoboy aguardando o valor do frete
    await prisma.order.update({
      where: { id: created.body.order.id },
      data: { shippingPending: true, shippingCents: 0 },
    });
    const res = await adminAgent
      .patch(`/api/admin/orders/${created.body.order.number}/shipping`)
      .send({ shippingCents: 2000 });
    expect(res.status).toBe(200);
    expect(res.body.order.totalCents).toBe(9980 - 998 + 2000);
  });
});

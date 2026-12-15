import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { clearShippingCache } from '../src/modules/shipping/shipping.service.js';
import { clearCepCache } from '../src/modules/shipping/viacep.js';
import { cancelExpiredOrders } from '../src/modules/orders/orders.cancel.js';
import { loggedAgent, prisma, resetDatabase } from './helpers.js';

beforeEach(async () => {
  await resetDatabase();
  clearShippingCache();
  clearCepCache();
});
afterEach(() => vi.restoreAllMocks());
afterAll(() => prisma.$disconnect());

const settings = {
  freeShippingEnabled: true,
  freeShippingFromCents: 19_900,
  flatShippingCents: 1500,
  localDeliveryEnabled: true,
  localDeliveryCities: [
    { city: 'Santo André', state: 'SP' },
    { city: 'São Bernardo do Campo', state: 'SP' },
  ],
};

/** CEPs do teste e a cidade que o ViaCEP (simulado) devolve para cada um. */
const viacep: Record<string, unknown> = {
  '09571010': { cep: '09571-010', localidade: 'Santo André', uf: 'SP' },
  '01310100': { cep: '01310-100', localidade: 'São Paulo', uf: 'SP' },
  '99999999': { erro: 'true' },
};

/** Simula o ViaCEP; qualquer outra chamada à internet falha o teste. */
function mockInternet() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    const cep = /viacep\.com\.br\/ws\/(\d{8})\/json/.exec(url)?.[1];
    if (!cep) throw new Error(`chamada inesperada: ${url}`);
    return new Response(JSON.stringify(viacep[cep] ?? { erro: 'true' }), { status: 200 });
  });
}

async function setup(priceCents = 4990) {
  const category = await prisma.category.create({ data: { name: 'Anéis', slug: 'aneis' } });
  const product = await prisma.product.create({
    data: {
      name: 'Anel',
      slug: 'anel',
      description: 'Anel.',
      priceCents,
      salePriceCents: priceCents,
      categoryId: category.id,
      variants: { create: { sku: 'ANE', stock: 10 } },
    },
    include: { variants: true },
  });
  const { agent: admin } = await loggedAgent('admin@exemplo.com', 'ADMIN');
  await admin.put('/api/admin/settings').send(settings);
  return { variantId: product.variants[0]!.id, admin };
}

const quote = (cep: string, variantId: string, quantity = 2) =>
  request(app)
    .post('/api/shipping/quote')
    .send({ cep, items: [{ variantId, quantity }] });

const ids = (res: request.Response) => res.body.options.map((o: { id: string }) => o.id);

/** Cliente logada com CPF e um endereço na cidade informada. */
async function customer(city: string, cep: string) {
  const { agent, user } = await loggedAgent('maria@exemplo.com');
  await prisma.user.update({ where: { id: user.id }, data: { cpf: '52998224725' } });
  const address = await prisma.address.create({
    data: {
      userId: user.id,
      cep,
      street: 'Rua Teste',
      number: '497',
      district: 'Centro',
      city,
      state: 'SP',
    },
  });
  return { agent, addressId: address.id };
}

describe('motoboy na cotação', () => {
  it('aparece só nas cidades marcadas, por último e "a combinar"', async () => {
    const { variantId } = await setup();
    mockInternet();

    const local = await quote('09571-010', variantId);
    expect(local.status).toBe(200);
    expect(ids(local)).toEqual(['fixo', 'motoboy']);
    expect(local.body.options[1]).toEqual({
      id: 'motoboy',
      name: 'Motoboy / Uber',
      carrier: null,
      priceCents: 0,
      days: null,
      isFree: false,
      priceToBeAgreed: true,
    });

    expect(ids(await quote('01310100', variantId))).toEqual(['fixo']); // São Paulo: fora da lista
    expect(ids(await quote('99999999', variantId))).toEqual(['fixo']); // CEP que não existe
  });

  it('motoboy desligado no painel: não aparece e nem consulta o ViaCEP', async () => {
    const { variantId, admin } = await setup();
    await admin.put('/api/admin/settings').send({ ...settings, localDeliveryEnabled: false });
    const fetchMock = mockInternet();

    expect(ids(await quote('09571010', variantId))).toEqual(['fixo']);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('ViaCEP fora do ar: a cotação continua, só sem o motoboy', async () => {
    const { variantId } = await setup();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('rede caiu'));

    const res = await quote('09571010', variantId);
    expect(res.status).toBe(200);
    expect(ids(res)).toEqual(['fixo']);
  });

  it('frete grátis vale para o motoboy: deixa de ser "a combinar"', async () => {
    const { variantId } = await setup(10_000);
    mockInternet();

    const res = await quote('09571010', variantId); // R$ 200,00
    expect(res.body.options[1]).toMatchObject({
      id: 'motoboy',
      priceCents: 0,
      isFree: true,
      priceToBeAgreed: false,
    });
  });

  it('consulta cada CEP no ViaCEP uma vez só', async () => {
    const { variantId } = await setup();
    const fetchMock = mockInternet();
    await quote('09571010', variantId);
    await quote('09571010', variantId, 3);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('pedido com motoboy', () => {
  it('nasce esperando o valor do frete, sem prazo para vencer', async () => {
    const { variantId } = await setup();
    const fetchMock = mockInternet();
    const { agent, addressId } = await customer('Santo André', '09571010');

    const res = await agent.post('/api/orders').send({
      items: [{ variantId, quantity: 2 }],
      addressId,
      shippingOptionId: 'motoboy',
      expectedTotalCents: 9980,
    });

    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({
      shippingService: 'Motoboy / Uber',
      shippingPending: true,
      shippingCents: 0,
      totalCents: 9980,
      expiresAt: null,
    });
    expect(res.body.order.events[0].note).toMatch(/valor da entrega por motoboy/);
    // A cidade veio do endereço: o ViaCEP nem foi consultado
    expect(fetchMock).not.toHaveBeenCalled();

    // Não vence sozinho e não dá para pagar ainda
    expect(await cancelExpiredOrders(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000))).toBe(0);
    const pay = await agent.post(`/api/orders/${res.body.order.number}/payment`);
    expect(pay.status).toBe(409);
    expect(pay.body.error.message).toMatch(/valor da entrega por motoboy/);
  });

  it('endereço fora das cidades: o motoboy é recusado', async () => {
    const { variantId } = await setup();
    mockInternet();
    const { agent, addressId } = await customer('São Paulo', '01310100');

    const res = await agent.post('/api/orders').send({
      items: [{ variantId, quantity: 2 }],
      addressId,
      shippingOptionId: 'motoboy',
      expectedTotalCents: 9980,
    });
    expect(res.status).toBe(409);
    expect(await prisma.order.count()).toBe(0);
  });

  it('o admin informa o frete: total atualizado, prazo começa e fica no histórico', async () => {
    const { variantId, admin } = await setup();
    mockInternet();
    const { agent, addressId } = await customer('Santo André', '09571010');
    const created = await agent.post('/api/orders').send({
      items: [{ variantId, quantity: 2 }],
      addressId,
      shippingOptionId: 'motoboy',
      expectedTotalCents: 9980,
    });
    const number = created.body.order.number;
    const url = `/api/admin/orders/${number}/shipping`;

    // Antes de informar o frete, não dá para marcar como pago
    const paid = await admin.patch(`/api/admin/orders/${number}/status`).send({ status: 'PAID' });
    expect(paid.status).toBe(409);

    // Cliente comum não informa frete; valor inválido é recusado
    expect((await agent.patch(url).send({ shippingCents: 1 })).status).toBe(403);
    expect((await admin.patch(url).send({ shippingCents: -5 })).status).toBe(400);
    expect((await admin.patch(url).send({ shippingCents: 12.5 })).status).toBe(400);

    const before = Date.now();
    const res = await admin.patch(url).send({ shippingCents: 1200 });
    expect(res.status).toBe(200);
    expect(res.body.order).toMatchObject({
      shippingPending: false,
      shippingCents: 1200,
      totalCents: 9980 + 1200,
    });
    expect(new Date(res.body.order.expiresAt).getTime()).toBeGreaterThan(before);
    expect(res.body.order.events.at(-1).note).toMatch(/Frete por motoboy: R\$\s12,00/);

    // A cliente vê o valor; informar de novo é recusado
    const mine = await agent.get(`/api/orders/${number}`);
    expect(mine.body.order.totalCents).toBe(11_180);
    expect((await admin.patch(url).send({ shippingCents: 500 })).status).toBe(409);

    // A lista do admin mostra quem ainda espera o valor
    const list = await admin.get('/api/admin/orders');
    expect(list.body.items[0].shippingPending).toBe(false);
  });

  it('filtro "frete a definir" no admin e etiqueta na lista da cliente', async () => {
    const { variantId, admin } = await setup();
    mockInternet();
    const { agent, addressId } = await customer('Santo André', '09571010');
    const order = (quantity: number, shippingOptionId: string, expectedTotalCents: number) =>
      agent.post('/api/orders').send({
        items: [{ variantId, quantity }],
        addressId,
        shippingOptionId,
        expectedTotalCents,
      });

    const moto = (await order(1, 'motoboy', 4990)).body.order.number;
    const canceled = (await order(1, 'motoboy', 4990)).body.order.number;
    await order(1, 'fixo', 4990 + 1500);
    await admin.patch(`/api/admin/orders/${canceled}/status`).send({ status: 'CANCELED' });

    // Só o motoboy ainda esperando: o cancelado e o de frete fixo ficam de fora
    const pending = await admin.get('/api/admin/orders?shippingPending=true');
    expect(pending.body.items.map((o: { number: number }) => o.number)).toEqual([moto]);
    expect((await admin.get('/api/admin/orders?shippingPending=true&status=PAID')).body.total).toBe(
      0,
    );
    // Valor estranho no filtro é ignorado (lista tudo)
    expect((await admin.get('/api/admin/orders?shippingPending=talvez')).body.total).toBe(3);

    // A lista da cliente também sabe quais pedidos esperam o frete
    const mine = await agent.get('/api/orders');
    const flags = Object.fromEntries(
      mine.body.items.map((o: { number: number; shippingPending: boolean }) => [
        o.number,
        o.shippingPending,
      ]),
    );
    expect(flags[moto]).toBe(true);
  });

  it('dois admins informando ao mesmo tempo: só um vale', async () => {
    const { variantId, admin } = await setup();
    mockInternet();
    const { agent, addressId } = await customer('Santo André', '09571010');
    const created = await agent.post('/api/orders').send({
      items: [{ variantId, quantity: 1 }],
      addressId,
      shippingOptionId: 'motoboy',
      expectedTotalCents: 4990,
    });
    const url = `/api/admin/orders/${created.body.order.number}/shipping`;

    const results = await Promise.all([
      admin.patch(url).send({ shippingCents: 1000 }),
      admin.patch(url).send({ shippingCents: 2000 }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const events = await prisma.orderEvent.count({ where: { note: { startsWith: 'Frete por' } } });
    expect(events).toBe(1);
  });
});

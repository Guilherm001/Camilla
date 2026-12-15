import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { loggedAgent, prisma, resetDatabase } from './helpers.js';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

const url = '/api/admin/settings';

const valid = {
  freeShippingEnabled: true,
  freeShippingFromCents: 15_000,
  flatShippingCents: 990,
  localDeliveryEnabled: true,
  localDeliveryCities: [
    { city: 'Santo André', state: 'SP' },
    { city: 'São Bernardo do Campo', state: 'SP' },
  ],
};

/** Anel de R$ 49,90 com estoque 10. */
async function createVariant() {
  const category = await prisma.category.create({ data: { name: 'Anéis', slug: 'aneis' } });
  const product = await prisma.product.create({
    data: {
      name: 'Anel',
      slug: 'anel',
      description: 'Anel.',
      priceCents: 4990,
      salePriceCents: 4990,
      categoryId: category.id,
      variants: { create: { sku: 'ANE', stock: 10 } },
    },
    include: { variants: true },
  });
  return product.variants[0]!.id;
}

const shippingQuote = (variantId: string, quantity: number) =>
  request(app)
    .post('/api/shipping/quote')
    .send({ cep: '01310100', items: [{ variantId, quantity }] });

describe('/api/admin/settings', () => {
  it('só admin vê e altera', async () => {
    const { agent: customer } = await loggedAgent('maria@exemplo.com');
    expect((await request(app).get(url)).status).toBe(401);
    expect((await customer.get(url)).status).toBe(403);
    expect((await customer.put(url).send(valid)).status).toBe(403);
  });

  it('sem nada salvo, mostra os valores padrão', async () => {
    const { agent: admin } = await loggedAgent('admin@exemplo.com', 'ADMIN');
    const res = await admin.get(url);
    expect(res.status).toBe(200);
    expect(res.body.settings).toEqual({
      freeShippingEnabled: true,
      freeShippingFromCents: 19_900,
      flatShippingCents: 1500,
      localDeliveryEnabled: false,
      localDeliveryCities: [],
    });
  });

  it('salva e devolve as configurações', async () => {
    const { agent: admin } = await loggedAgent('admin@exemplo.com', 'ADMIN');
    const saved = await admin.put(url).send({
      ...valid,
      localDeliveryCities: [{ city: '  Santo André ', state: 'SP' }],
    });
    expect(saved.status).toBe(200);
    expect(saved.body.settings.localDeliveryCities).toEqual([{ city: 'Santo André', state: 'SP' }]);

    // Salvar de novo atualiza a mesma linha
    await admin.put(url).send(valid);
    expect((await admin.get(url)).body.settings).toEqual(valid);
    expect(await prisma.storeSettings.count()).toBe(1);
  });

  it('valida os valores e a lista de cidades', async () => {
    const { agent: admin } = await loggedAgent('admin@exemplo.com', 'ADMIN');
    const invalid = [
      { ...valid, freeShippingFromCents: 0 },
      { ...valid, flatShippingCents: -1 },
      { ...valid, flatShippingCents: 9.5 },
      { ...valid, localDeliveryCities: [{ city: 'Santo André', state: 'XX' }] },
      { ...valid, localDeliveryCities: [{ city: '', state: 'SP' }] },
      {
        ...valid,
        localDeliveryCities: [
          { city: 'Santo André', state: 'SP' },
          { city: 'SANTO ANDRE', state: 'SP' }, // mesma cidade, escrita diferente
        ],
      },
    ];
    for (const body of invalid) {
      const res = await admin.put(url).send(body);
      expect(res.status, JSON.stringify(body)).toBe(400);
    }
    expect(await prisma.storeSettings.count()).toBe(0);
  });
});

describe('o frete segue as configurações', () => {
  it('frete fixo e valor do frete grátis definidos pelo admin', async () => {
    const variantId = await createVariant();
    const { agent: admin } = await loggedAgent('admin@exemplo.com', 'ADMIN');
    await admin.put(url).send(valid); // fixo R$ 9,90; grátis a partir de R$ 150

    let res = await shippingQuote(variantId, 2); // R$ 99,80
    expect(res.body.freeShippingFromCents).toBe(15_000);
    expect(res.body.options[0]).toMatchObject({ id: 'fixo', priceCents: 990, isFree: false });

    res = await shippingQuote(variantId, 4); // R$ 199,60
    expect(res.body.options[0]).toMatchObject({ priceCents: 0, isFree: true });
  });

  it('frete grátis desligado: cobra sempre, e a sacola não mostra a meta', async () => {
    const variantId = await createVariant();
    const { agent: admin } = await loggedAgent('admin@exemplo.com', 'ADMIN');
    await admin.put(url).send({ ...valid, freeShippingEnabled: false });

    const res = await shippingQuote(variantId, 10); // R$ 499,00
    expect(res.body.freeShippingFromCents).toBeNull();
    expect(res.body.options[0]).toMatchObject({ priceCents: 990, isFree: false });

    const cart = await request(app)
      .post('/api/cart/quote')
      .send({ items: [{ variantId, quantity: 1 }] });
    expect(cart.body.cart.freeShippingFromCents).toBeNull();
  });

  it('o checkout cobra o frete fixo configurado', async () => {
    const variantId = await createVariant();
    const { agent: admin } = await loggedAgent('admin@exemplo.com', 'ADMIN');
    await admin.put(url).send(valid);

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
    const body = { items: [{ variantId, quantity: 1 }], addressId: address.id };

    // O valor antigo (R$ 15,00) não vale mais
    expect(
      (await agent.post('/api/orders').send({ ...body, expectedTotalCents: 4990 + 1500 })).status,
    ).toBe(409);
    const res = await agent.post('/api/orders').send({ ...body, expectedTotalCents: 4990 + 990 });
    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({ shippingCents: 990, totalCents: 5980 });
  });
});

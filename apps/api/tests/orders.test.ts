import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { loggedAgent, prisma, resetDatabase } from './helpers.js';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

const VALID_CPF = '52998224725';
const OTHER_CPF = '11144477735';

/** Anel R$ 49,90 com duas variações (Dourado: 5 em estoque; Prateado: 1). */
async function createCatalog() {
  const category = await prisma.category.create({ data: { name: 'Anéis', slug: 'aneis' } });
  const product = await prisma.product.create({
    data: {
      name: 'Anel Solitário',
      slug: 'anel-solitario',
      description: 'Anel com zircônia.',
      priceCents: 4990,
      salePriceCents: 4990,
      categoryId: category.id,
      variants: {
        create: [
          { sku: 'ANE-SOL-DOUR', color: 'Dourado', size: '16', stock: 5 },
          { sku: 'ANE-SOL-PRAT', color: 'Prateado', size: '16', stock: 1 },
        ],
      },
      images: { create: { url: '/uploads/products/anel.webp', position: 0 } },
    },
    include: { variants: true },
  });
  const id = (sku: string) => product.variants.find((v) => v.sku === sku)!.id;
  return { product, dourado: id('ANE-SOL-DOUR'), prateado: id('ANE-SOL-PRAT') };
}

/** Cliente logado, com um endereço (e CPF, se pedido). */
async function customer(email: string, { cpf }: { cpf?: string } = {}) {
  const { agent, user } = await loggedAgent(email);
  if (cpf) await prisma.user.update({ where: { id: user.id }, data: { cpf } });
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

const stockOf = async (variantId: string) =>
  (await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } })).stock;

describe('POST /api/orders (checkout)', () => {
  it('exige login', async () => {
    const res = await request(app).post('/api/orders').send({});
    expect(res.status).toBe(401);
  });

  it('cria o pedido com a cópia dos dados, baixa o estoque e salva o CPF no perfil', async () => {
    const { dourado } = await createCatalog();
    const { agent, user, addressId } = await customer('maria@exemplo.com');

    const res = await agent.post('/api/orders').send({
      items: [{ variantId: dourado, quantity: 2 }],
      addressId,
      cpf: '529.982.247-25',
      expectedTotalCents: 2 * 4990 + 1500,
    });

    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({
      status: 'AWAITING_PAYMENT',
      subtotalCents: 9980,
      shippingCents: 1500,
      totalCents: 11480,
      customer: { email: 'maria@exemplo.com', cpfMasked: '***.982.247-**' },
      shippingAddress: { street: 'Avenida Paulista', city: 'São Paulo', state: 'SP' },
    });
    expect(res.body.order.number).toBeGreaterThanOrEqual(1001);
    expect(res.body.order.events).toEqual([
      expect.objectContaining({ status: 'AWAITING_PAYMENT', note: 'Pedido recebido.' }),
    ]);
    expect(res.body.order.items).toEqual([
      expect.objectContaining({
        productName: 'Anel Solitário',
        productSlug: 'anel-solitario',
        variantLabel: 'Dourado · 16',
        imageUrl: '/uploads/products/anel.webp',
        unitPriceCents: 4990,
        quantity: 2,
        totalCents: 9980,
      }),
    ]);
    // A resposta não traz o CPF inteiro
    expect(JSON.stringify(res.body)).not.toContain(VALID_CPF);

    // Prazo para pagar: 24 horas a partir da criação
    const { createdAt, expiresAt, paidAt } = res.body.order;
    expect(new Date(expiresAt).getTime() - new Date(createdAt).getTime()).toBeCloseTo(
      24 * 60 * 60 * 1000,
      -4, // tolerância de alguns segundos
    );
    expect(paidAt).toBeNull();

    expect(await stockOf(dourado)).toBe(3);
    const saved = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(saved.cpf).toBe(VALID_CPF);
  });

  it('CPF é opcional: sem ele o pedido sai sem CPF e o perfil continua sem', async () => {
    const { dourado } = await createCatalog();
    const { agent, addressId, user } = await customer('maria@exemplo.com');
    const body = { items: [{ variantId: dourado, quantity: 1 }], addressId };

    const res = await agent.post('/api/orders').send({ ...body, expectedTotalCents: 6490 });
    expect(res.status).toBe(201);
    expect(res.body.order.customer.cpfMasked).toBeNull();
    const order = await prisma.order.findFirstOrThrow();
    expect(order.customerCpf).toBeNull();
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).cpf).toBeNull();
  });

  it('CPF informado precisa ser válido', async () => {
    const { dourado } = await createCatalog();
    const { agent, addressId } = await customer('maria@exemplo.com');
    const body = { items: [{ variantId: dourado, quantity: 1 }], addressId };

    const invalid = await agent
      .post('/api/orders')
      .send({ ...body, cpf: '111.111.111-11', expectedTotalCents: 6490 });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.fields.cpf).toBeDefined();
  });

  it('usa o CPF do perfil quando ele já existe', async () => {
    const { dourado } = await createCatalog();
    const { agent, addressId } = await customer('maria@exemplo.com', { cpf: VALID_CPF });
    const res = await agent.post('/api/orders').send({
      items: [{ variantId: dourado, quantity: 1 }],
      addressId,
      cpf: OTHER_CPF, // ignorado: vale o do perfil
      expectedTotalCents: 6490,
    });
    expect(res.status).toBe(201);
    expect(res.body.order.customer.cpfMasked).toBe('***.982.247-**');
  });

  it('recusa CPF de outra conta sem criar nada', async () => {
    const { dourado } = await createCatalog();
    await customer('joana@exemplo.com', { cpf: VALID_CPF });
    const { agent, addressId } = await customer('maria@exemplo.com');

    const res = await agent.post('/api/orders').send({
      items: [{ variantId: dourado, quantity: 1 }],
      addressId,
      cpf: VALID_CPF,
      expectedTotalCents: 6490,
    });

    expect(res.status).toBe(409);
    expect(res.body.error.fields.cpf).toBeDefined();
    expect(await prisma.order.count()).toBe(0);
    expect(await stockOf(dourado)).toBe(5);
  });

  it('não aceita endereço de outra pessoa', async () => {
    const { dourado } = await createCatalog();
    const other = await customer('joana@exemplo.com');
    const { agent } = await customer('maria@exemplo.com', { cpf: VALID_CPF });

    const res = await agent.post('/api/orders').send({
      items: [{ variantId: dourado, quantity: 1 }],
      addressId: other.addressId,
      expectedTotalCents: 6490,
    });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.addressId).toBeDefined();
  });

  it('recusa se o preço mudou depois que o cliente viu o total', async () => {
    const { product, dourado } = await createCatalog();
    const { agent, addressId } = await customer('maria@exemplo.com', { cpf: VALID_CPF });
    // O admin aumentou o preço enquanto o cliente estava no checkout
    await prisma.product.update({
      where: { id: product.id },
      data: { priceCents: 5990, salePriceCents: 5990 },
    });

    const res = await agent.post('/api/orders').send({
      items: [{ variantId: dourado, quantity: 1 }],
      addressId,
      expectedTotalCents: 6490, // o total antigo
    });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toContain('mudaram');
    expect(await prisma.order.count()).toBe(0);
    expect(await stockOf(dourado)).toBe(5);
  });

  it('recusa se não há estoque suficiente (nada é baixado)', async () => {
    const { dourado, prateado } = await createCatalog();
    const { agent, addressId } = await customer('maria@exemplo.com', { cpf: VALID_CPF });

    const res = await agent.post('/api/orders').send({
      items: [
        { variantId: dourado, quantity: 1 },
        { variantId: prateado, quantity: 2 }, // só tem 1
      ],
      addressId,
      expectedTotalCents: 3 * 4990 + 1500,
    });

    expect(res.status).toBe(409);
    expect(await stockOf(dourado)).toBe(5); // a transação desfez tudo
    expect(await stockOf(prateado)).toBe(1);
  });

  it('sacola vazia é recusada', async () => {
    const { agent, addressId } = await customer('maria@exemplo.com', { cpf: VALID_CPF });
    const res = await agent
      .post('/api/orders')
      .send({ items: [], addressId, expectedTotalCents: 0 });
    expect(res.status).toBe(400);
  });
});

describe('compras ao mesmo tempo', () => {
  it('duas pessoas comprando a última unidade: só uma consegue', async () => {
    const { prateado } = await createCatalog(); // estoque 1
    const ana = await customer('ana@exemplo.com', { cpf: VALID_CPF });
    const bia = await customer('bia@exemplo.com', { cpf: OTHER_CPF });
    const body = (addressId: string) => ({
      items: [{ variantId: prateado, quantity: 1 }],
      addressId,
      expectedTotalCents: 6490,
    });

    // As duas requisições saem juntas
    const results = await Promise.all([
      ana.agent.post('/api/orders').send(body(ana.addressId)),
      bia.agent.post('/api/orders').send(body(bia.addressId)),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await prisma.order.count()).toBe(1);
    expect(await stockOf(prateado)).toBe(0); // nunca negativo
  });

  it('cinco pessoas, três unidades: exatamente três pedidos', async () => {
    const { dourado } = await createCatalog();
    await prisma.productVariant.update({ where: { id: dourado }, data: { stock: 3 } });
    const cpfs = ['52998224725', '11144477735', '39053344705', '74282563003', '86288366757'];
    const buyers = await Promise.all(
      cpfs.map((cpf, i) => customer(`cliente${i}@exemplo.com`, { cpf })),
    );

    const results = await Promise.all(
      buyers.map(({ agent, addressId }) =>
        agent.post('/api/orders').send({
          items: [{ variantId: dourado, quantity: 1 }],
          addressId,
          expectedTotalCents: 6490,
        }),
      ),
    );

    expect(results.filter((r) => r.status === 201)).toHaveLength(3);
    expect(results.filter((r) => r.status === 409)).toHaveLength(2);
    expect(await stockOf(dourado)).toBe(0);
  });
});

describe('Meus pedidos', () => {
  async function placeOrder(agent: request.Agent, addressId: string, variantId: string) {
    const res = await agent.post('/api/orders').send({
      items: [{ variantId, quantity: 1 }],
      addressId,
      expectedTotalCents: 6490,
    });
    expect(res.status).toBe(201);
    return res.body.order as { number: number };
  }

  it('lista só os pedidos do cliente, do mais novo para o mais antigo', async () => {
    const { dourado } = await createCatalog();
    const maria = await customer('maria@exemplo.com', { cpf: VALID_CPF });
    const joana = await customer('joana@exemplo.com', { cpf: OTHER_CPF });
    const first = await placeOrder(maria.agent, maria.addressId, dourado);
    const second = await placeOrder(maria.agent, maria.addressId, dourado);
    await placeOrder(joana.agent, joana.addressId, dourado);

    const res = await maria.agent.get('/api/orders');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.items.map((o: { number: number }) => o.number)).toEqual([
      second.number,
      first.number,
    ]);
    expect(res.body.items[0]).toMatchObject({
      status: 'AWAITING_PAYMENT',
      itemCount: 1,
      totalCents: 6490,
      imageUrl: '/uploads/products/anel.webp',
    });
  });

  it('mostra o detalhe pelo número; pedido de outra pessoa é 404', async () => {
    const { dourado } = await createCatalog();
    const maria = await customer('maria@exemplo.com', { cpf: VALID_CPF });
    const joana = await customer('joana@exemplo.com', { cpf: OTHER_CPF });
    const order = await placeOrder(maria.agent, maria.addressId, dourado);

    const mine = await maria.agent.get(`/api/orders/${order.number}`);
    expect(mine.status).toBe(200);
    expect(mine.body.order.number).toBe(order.number);

    expect((await joana.agent.get(`/api/orders/${order.number}`)).status).toBe(404);
    expect((await maria.agent.get('/api/orders/abc')).status).toBe(404);
    expect((await maria.agent.get('/api/orders/999999')).status).toBe(404);
  });

  it('o pedido guarda o endereço mesmo que o cliente o apague depois', async () => {
    const { dourado } = await createCatalog();
    const maria = await customer('maria@exemplo.com', { cpf: VALID_CPF });
    const order = await placeOrder(maria.agent, maria.addressId, dourado);

    await maria.agent.delete(`/api/me/addresses/${maria.addressId}`).expect(204);

    const res = await maria.agent.get(`/api/orders/${order.number}`);
    expect(res.body.order.shippingAddress.street).toBe('Avenida Paulista');
  });
});

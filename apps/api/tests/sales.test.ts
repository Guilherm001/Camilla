import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { addDays, daysBetween } from '../src/modules/sales/days.js';
import { createUser, loggedAgent, prisma, resetDatabase } from './helpers.js';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

type Agent = Awaited<ReturnType<typeof loggedAgent>>['agent'];

async function admin() {
  return (await loggedAgent('admin@exemplo.com', 'ADMIN')).agent;
}

/** Dois produtos em categorias diferentes; o anel tem duas cores. */
async function catalog() {
  const aneis = await prisma.category.create({ data: { name: 'Anéis', slug: 'aneis' } });
  const colares = await prisma.category.create({ data: { name: 'Colares', slug: 'colares' } });
  const anel = await prisma.product.create({
    data: {
      name: 'Anel Folhas',
      slug: 'anel-folhas',
      description: 'Anel.',
      priceCents: 4990,
      salePriceCents: 4990,
      categoryId: aneis.id,
      variants: {
        create: [
          { sku: 'ANE-DOU', color: 'Dourado', stock: 5 },
          { sku: 'ANE-PRA', color: 'Prata', stock: 2 },
        ],
      },
    },
    include: { variants: { orderBy: { sku: 'asc' } } },
  });
  const colar = await prisma.product.create({
    data: {
      name: 'Colar Pérola',
      slug: 'colar-perola',
      description: 'Colar.',
      priceCents: 8990,
      salePriceCents: 8990,
      categoryId: colares.id,
      variants: { create: { sku: 'COL', stock: 10 } },
    },
    include: { variants: true },
  });
  return {
    anel,
    colar,
    dourado: anel.variants[0]!.id,
    prata: anel.variants[1]!.id,
    colarVariant: colar.variants[0]!.id,
  };
}

const stockOf = async (variantId: string) =>
  (await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } })).stock;

const sale = (data: object = {}) => ({
  channel: 'INSTAGRAM',
  paymentMethod: 'PIX',
  soldOn: '2026-12-10',
  items: [],
  ...data,
});

describe('proteção', () => {
  it('as rotas novas são só para o admin', async () => {
    const paths = [
      '/api/admin/store-customers',
      '/api/admin/manual-sales',
      '/api/admin/purchases',
      '/api/admin/expenses',
      '/api/admin/reports/sales?from=2026-12-01&to=2026-12-31',
    ];
    const { agent } = await loggedAgent('cliente@exemplo.com');
    for (const path of paths) {
      expect((await request(app).get(path)).status).toBe(401);
      expect((await agent.get(path)).status).toBe(403);
    }
    expect((await agent.post('/api/admin/manual-sales').send(sale())).status).toBe(403);
  });
});

describe('clientes cadastradas pela vendedora', () => {
  it('cadastra, edita, busca e apaga', async () => {
    const agent = await admin();
    const created = await agent.post('/api/admin/store-customers').send({
      name: '  Joana Lima ',
      phone: '(11) 98888-7777',
      instagram: '@joana.lima',
      email: '',
    });
    expect(created.status).toBe(201);
    expect(created.body.customer).toMatchObject({
      name: 'Joana Lima',
      phone: '11988887777',
      instagram: 'joana.lima',
      email: null,
      salesCount: 0,
    });
    const id = created.body.customer.id;

    const invalid = await agent
      .post('/api/admin/store-customers')
      .send({ name: 'A', phone: '123', instagram: 'nome com espaço' });
    expect(invalid.status).toBe(400);
    expect(Object.keys(invalid.body.error.fields)).toEqual(
      expect.arrayContaining(['name', 'phone', 'instagram']),
    );

    const edited = await agent
      .put(`/api/admin/store-customers/${id}`)
      .send({ name: 'Joana Lima Souza', notes: 'Gosta de prata' });
    expect(edited.body.customer).toMatchObject({ name: 'Joana Lima Souza', phone: null });

    // A busca do formulário de venda acha fichas e clientes do site
    await createUser({ email: 'joana.site@exemplo.com' });
    await prisma.user.update({
      where: { email: 'joana.site@exemplo.com' },
      data: { name: 'Joana do Site' },
    });
    const options = await agent.get('/api/admin/store-customers/options?search=joana');
    expect(options.body.options).toEqual([
      expect.objectContaining({ kind: 'store', id, name: 'Joana Lima Souza' }),
      expect.objectContaining({ kind: 'site', name: 'Joana do Site' }),
    ]);

    const list = await agent.get('/api/admin/store-customers?search=souza');
    expect(list.body.total).toBe(1);

    expect((await agent.delete(`/api/admin/store-customers/${id}`)).status).toBe(204);
    expect((await agent.delete(`/api/admin/store-customers/${id}`)).status).toBe(404);
  });
});

describe('vendas fora do site', () => {
  it('registra a venda, baixa o estoque e calcula o total', async () => {
    const agent = await admin();
    const { dourado, colarVariant } = await catalog();
    const joana = (await agent.post('/api/admin/store-customers').send({ name: 'Joana Lima' })).body
      .customer;

    const res = await agent.post('/api/admin/manual-sales').send(
      sale({
        customer: { kind: 'store', id: joana.id },
        items: [
          { variantId: dourado, quantity: 2, unitPriceCents: 4500 },
          { variantId: colarVariant, quantity: 1, unitPriceCents: 8990 },
          { name: 'Embalagem presente', quantity: 1, unitPriceCents: 500 },
        ],
        discountCents: 990,
        shippingCents: 1000,
        notes: 'Entregue no metrô',
      }),
    );

    expect(res.status).toBe(201);
    expect(res.body.sale).toMatchObject({
      number: expect.any(Number),
      customer: { kind: 'store', id: joana.id },
      customerName: 'Joana Lima',
      soldOn: '2026-12-10',
      subtotalCents: 9000 + 8990 + 500,
      discountCents: 990,
      shippingCents: 1000,
      totalCents: 18490 - 990 + 1000,
    });
    expect(res.body.sale.items.map((i: { productName: string }) => i.productName)).toEqual([
      'Anel Folhas',
      'Colar Pérola',
      'Embalagem presente',
    ]);
    expect(res.body.sale.items[0].variantLabel).toBe('Dourado');
    expect(await stockOf(dourado)).toBe(3);
    expect(await stockOf(colarVariant)).toBe(9);

    // Lista do período com a soma
    const list = await agent.get('/api/admin/manual-sales?from=2026-12-01&to=2026-12-31');
    expect(list.body).toMatchObject({ total: 1, sumCents: 18500 });
    const outside = await agent.get('/api/admin/manual-sales?from=2026-12-11&to=2026-12-31');
    expect(outside.body).toMatchObject({ total: 0, sumCents: 0 });

    // Apagar a ficha não apaga a venda: o nome continua
    await agent.delete(`/api/admin/store-customers/${joana.id}`);
    const again = await agent.get(`/api/admin/manual-sales/${res.body.sale.id}`);
    expect(again.body.sale).toMatchObject({ customer: null, customerName: 'Joana Lima' });
  });

  it('sem estoque suficiente: recusa e não mexe em nada', async () => {
    const agent = await admin();
    const { dourado, prata } = await catalog();

    const res = await agent.post('/api/admin/manual-sales').send(
      sale({
        items: [
          { variantId: dourado, quantity: 1, unitPriceCents: 4990 },
          // A mesma peça em duas linhas soma: 2 + 1 = 3, mas só há 2
          { variantId: prata, quantity: 2, unitPriceCents: 4990 },
          { variantId: prata, quantity: 1, unitPriceCents: 4990 },
        ],
      }),
    );

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe(
      'Só há 2 de "Anel Folhas (Prata)" no estoque. Ajuste a quantidade ou o estoque.',
    );
    expect(await stockOf(dourado)).toBe(5); // a baixa da primeira linha foi desfeita
    expect(await stockOf(prata)).toBe(2);
    expect(await prisma.manualSale.count()).toBe(0);
  });

  it('valida a venda', async () => {
    const agent = await admin();
    const { dourado } = await catalog();
    const res = await agent.post('/api/admin/manual-sales').send(
      sale({
        channel: 'TELEPATIA',
        items: [{ variantId: dourado, quantity: 1, unitPriceCents: 1000 }],
        discountCents: 2000,
      }),
    );
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.fields)).toEqual(['channel']);

    const bigDiscount = await agent.post('/api/admin/manual-sales').send(
      sale({
        items: [{ variantId: dourado, quantity: 1, unitPriceCents: 1000 }],
        discountCents: 2000,
      }),
    );
    expect(bigDiscount.body.error.fields.discountCents).toEqual([
      'O desconto não pode ser maior que o valor das peças',
    ]);

    const empty = await agent.post('/api/admin/manual-sales').send(sale());
    expect(empty.body.error.fields.items).toEqual(['Adicione pelo menos uma peça']);

    const noName = await agent
      .post('/api/admin/manual-sales')
      .send(sale({ items: [{ quantity: 1, unitPriceCents: 100 }] }));
    expect(noName.status).toBe(400);
  });

  it('excluir a venda devolve as peças (uma vez só)', async () => {
    const agent = await admin();
    const { dourado } = await catalog();
    const created = await agent
      .post('/api/admin/manual-sales')
      .send(sale({ items: [{ variantId: dourado, quantity: 3, unitPriceCents: 4990 }] }));
    expect(await stockOf(dourado)).toBe(2);

    const [a, b] = await Promise.all([
      agent.delete(`/api/admin/manual-sales/${created.body.sale.id}`),
      agent.delete(`/api/admin/manual-sales/${created.body.sale.id}`),
    ]);
    expect([a.status, b.status].sort()).toEqual([204, 404]);
    expect(await stockOf(dourado)).toBe(5);
  });

  it('produto com venda fora do site não pode ser excluído', async () => {
    const agent = await admin();
    const { anel, dourado } = await catalog();
    await agent
      .post('/api/admin/manual-sales')
      .send(sale({ items: [{ variantId: dourado, quantity: 1, unitPriceCents: 4990 }] }));
    const res = await agent.delete(`/api/admin/products/${anel.id}`);
    expect(res.status).toBe(409);
  });
});

describe('compras de mercadoria', () => {
  it('a compra soma no estoque; excluir tira de novo', async () => {
    const agent = await admin();
    const { dourado, colarVariant } = await catalog();
    const res = await agent.post('/api/admin/purchases').send({
      supplier: 'Atacado 25 de Março',
      purchasedOn: '2026-12-05',
      items: [
        { variantId: dourado, quantity: 10, unitCostCents: 1200 },
        { variantId: colarVariant, quantity: 4, unitCostCents: 2500 },
      ],
      extraCents: 1500,
    });
    expect(res.status).toBe(201);
    expect(res.body.purchase).toMatchObject({
      supplier: 'Atacado 25 de Março',
      purchasedOn: '2026-12-05',
      totalCents: 12000 + 10000 + 1500,
    });
    expect(await stockOf(dourado)).toBe(15);
    expect(await stockOf(colarVariant)).toBe(14);

    const list = await agent.get('/api/admin/purchases?from=2026-12-01&to=2026-12-31');
    expect(list.body).toMatchObject({ total: 1, sumCents: 23500 });

    expect((await agent.delete(`/api/admin/purchases/${res.body.purchase.id}`)).status).toBe(204);
    expect(await stockOf(dourado)).toBe(5);
    expect(await stockOf(colarVariant)).toBe(10);
  });

  it('não exclui a compra se as peças já saíram', async () => {
    const agent = await admin();
    const { prata } = await catalog();
    const purchase = await agent.post('/api/admin/purchases').send({
      purchasedOn: '2026-12-05',
      items: [{ variantId: prata, quantity: 3, unitCostCents: 1000 }],
    });
    // 2 + 3 = 5 no estoque; vende 4
    await agent
      .post('/api/admin/manual-sales')
      .send(sale({ items: [{ variantId: prata, quantity: 4, unitPriceCents: 4990 }] }));

    const res = await agent.delete(`/api/admin/purchases/${purchase.body.purchase.id}`);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/já saíram \(só há 1 no estoque\)/);
    expect(await stockOf(prata)).toBe(1);
    expect(await prisma.purchase.count()).toBe(1);
  });
});

describe('despesas', () => {
  it('cadastra, edita, lista com a soma e apaga', async () => {
    const agent = await admin();
    const created = await agent.post('/api/admin/expenses').send({
      description: 'Sacolinhas',
      category: 'PACKAGING',
      amountCents: 3990,
      spentOn: '2026-12-02',
    });
    expect(created.status).toBe(201);
    await agent.post('/api/admin/expenses').send({
      description: 'Etiquetas Correios',
      category: 'SHIPPING',
      amountCents: 2000,
      spentOn: '2026-11-30',
    });

    const december = await agent.get('/api/admin/expenses?from=2026-12-01&to=2026-12-31');
    expect(december.body).toMatchObject({ total: 1, sumCents: 3990 });

    const edited = await agent.put(`/api/admin/expenses/${created.body.expense.id}`).send({
      description: 'Sacolinhas e laços',
      category: 'PACKAGING',
      amountCents: 4590,
      spentOn: '2026-12-02',
    });
    expect(edited.body.expense).toMatchObject({ amountCents: 4590, spentOn: '2026-12-02' });

    const zero = await agent
      .post('/api/admin/expenses')
      .send({ description: 'Nada', category: 'OTHER', amountCents: 0, spentOn: '2026-12-02' });
    expect(zero.status).toBe(400);

    expect((await agent.delete(`/api/admin/expenses/${created.body.expense.id}`)).status).toBe(204);
    expect((await agent.get('/api/admin/expenses')).body.total).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Relatório
// ---------------------------------------------------------------------------

async function siteOrder(
  userId: string,
  data: {
    status: 'PAID' | 'DELIVERED' | 'AWAITING_PAYMENT' | 'CANCELED';
    paidAt: string | null;
    items: { productId: string; variantId: string; name: string; quantity: number; unit: number }[];
    shippingCents?: number;
    discountCents?: number;
  },
) {
  const subtotal = data.items.reduce((sum, i) => sum + i.unit * i.quantity, 0);
  const shipping = data.shippingCents ?? 1500;
  const discount = data.discountCents ?? 0;
  return prisma.order.create({
    data: {
      userId,
      status: data.status,
      paidAt: data.paidAt ? new Date(data.paidAt) : null,
      subtotalCents: subtotal,
      discountCents: discount,
      shippingCents: shipping,
      totalCents: subtotal - discount + shipping,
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
        create: data.items.map((i) => ({
          productId: i.productId,
          variantId: i.variantId,
          productName: i.name,
          sku: 'X',
          unitPriceCents: i.unit,
          quantity: i.quantity,
          totalCents: i.unit * i.quantity,
        })),
      },
    },
  });
}

async function reportScenario(agent: Agent) {
  const c = await catalog();
  const maria = await createUser({ email: 'maria@exemplo.com' });
  const anelItem = (quantity: number) => ({
    productId: c.anel.id,
    variantId: c.dourado,
    name: 'Anel Folhas',
    quantity,
    unit: 4990,
  });
  const colarItem = (quantity: number) => ({
    productId: c.colar.id,
    variantId: c.colarVariant,
    name: 'Colar Pérola',
    quantity,
    unit: 8990,
  });

  // Site: 2 pagos em dezembro, 1 aguardando e 1 cancelado (não contam), 1 em novembro
  await siteOrder(maria.id, {
    status: 'PAID',
    paidAt: '2026-12-03T15:00:00-03:00',
    items: [anelItem(2)],
  }); // 9980 + 1500 = 11480
  await siteOrder(maria.id, {
    status: 'DELIVERED',
    paidAt: '2026-12-08T23:30:00-03:00', // ainda dia 8 em Brasília
    items: [colarItem(1)],
    discountCents: 990,
  }); // 8990 - 990 + 1500 = 9500
  await siteOrder(maria.id, { status: 'AWAITING_PAYMENT', paidAt: null, items: [colarItem(5)] });
  await siteOrder(maria.id, {
    status: 'CANCELED',
    paidAt: '2026-12-04T10:00:00-03:00',
    items: [colarItem(5)],
  });
  await siteOrder(maria.id, {
    status: 'PAID',
    paidAt: '2026-11-20T10:00:00-03:00',
    items: [anelItem(1)],
  }); // novembro: 4990 + 1500 = 6490

  // Fora do site: Joana (ficha) compra 2x; Maria (do site) compra 1x pelo WhatsApp; 1 avulsa
  const joana = (await agent.post('/api/admin/store-customers').send({ name: 'Joana Lima' })).body
    .customer;
  const post = (data: object) => agent.post('/api/admin/manual-sales').send(sale(data));
  await post({
    customer: { kind: 'store', id: joana.id },
    soldOn: '2026-12-05',
    channel: 'INSTAGRAM',
    paymentMethod: 'PIX',
    items: [{ variantId: c.colarVariant, quantity: 2, unitPriceCents: 8000 }],
  }); // 16000
  await post({
    customer: { kind: 'store', id: joana.id },
    soldOn: '2026-12-09',
    channel: 'FAIR',
    paymentMethod: 'CASH',
    items: [{ name: 'Kit presente', quantity: 1, unitPriceCents: 3000 }],
  }); // 3000
  await post({
    customer: { kind: 'site', id: maria.id },
    soldOn: '2026-12-09',
    channel: 'WHATSAPP',
    paymentMethod: 'PIX',
    items: [{ variantId: c.dourado, quantity: 1, unitPriceCents: 4990 }],
    shippingCents: 800,
  }); // 5790
  await post({
    soldOn: '2026-12-10',
    channel: 'IN_PERSON',
    paymentMethod: 'CREDIT_CARD',
    items: [{ variantId: c.prata, quantity: 1, unitPriceCents: 4990 }],
  }); // 4990

  // Saídas de dezembro
  await agent.post('/api/admin/purchases').send({
    purchasedOn: '2026-12-01',
    items: [{ variantId: c.dourado, quantity: 10, unitCostCents: 1000 }],
    extraCents: 500,
  }); // 10500
  await agent.post('/api/admin/expenses').send({
    description: 'Sacolinhas',
    category: 'PACKAGING',
    amountCents: 2500,
    spentOn: '2026-12-02',
  });
  return { c, maria, joana };
}

describe('relatório de vendas', () => {
  it('junta site e fora do site, com rankings e o caixa', async () => {
    const agent = await admin();
    const { c, maria, joana } = await reportScenario(agent);

    const res = await agent.get('/api/admin/reports/sales?from=2026-12-01&to=2026-12-10');
    expect(res.status).toBe(200);
    const r = res.body.report;

    // Só o valor das peças (com desconto): o frete fica de fora
    const site = 9980 + 8000;
    const manual = 16000 + 3000 + 4990 + 4990;
    expect(r.totals).toEqual({
      salesCount: 6,
      itemsCount: 2 + 1 + 2 + 1 + 1 + 1,
      productsCents: 9980 + 8000 + 16000 + 3000 + 4990 + 4990,
      shippingCents: 1500 + 1500 + 800,
      revenueCents: site + manual,
      averageTicketCents: Math.round((site + manual) / 6),
    });
    expect(r.bySource.site).toMatchObject({ salesCount: 2, revenueCents: site });
    expect(r.bySource.manual).toMatchObject({ salesCount: 4, revenueCents: manual });

    // Período anterior do mesmo tamanho (21/11 a 30/11): o pedido de 20/11 fica de fora
    expect(r.previous).toMatchObject({ from: '2026-11-21', to: '2026-11-30', salesCount: 0 });

    // Mais vendidos: anel (2 site + 1 WhatsApp + 1 prata) = 4 peças
    expect(r.topProducts[0]).toMatchObject({
      productId: c.anel.id,
      name: 'Anel Folhas',
      quantity: 4,
      revenueCents: 9980 + 4990 + 4990,
    });
    expect(r.topProducts[1]).toMatchObject({ productId: c.colar.id, quantity: 3 });
    expect(r.topProducts[2]).toMatchObject({ productId: null, name: 'Kit presente' });

    // Maria comprou no site E pelo WhatsApp: aparece uma vez só, somando tudo
    expect(r.topCustomers).toEqual([
      expect.objectContaining({
        kind: 'site',
        id: maria.id,
        salesCount: 3,
        totalCents: site + 4990,
        lastPurchaseOn: '2026-12-09',
      }),
      expect.objectContaining({
        kind: 'store',
        id: joana.id,
        name: 'Joana Lima',
        salesCount: 2,
        totalCents: 19000,
      }),
    ]);

    expect(r.byCategory).toEqual([
      { name: 'Colares', quantity: 3, revenueCents: 8990 + 16000 },
      { name: 'Anéis', quantity: 4, revenueCents: 9980 + 4990 + 4990 },
      { name: 'Itens avulsos', quantity: 1, revenueCents: 3000 },
    ]);
    expect(r.byChannel.map((ch: { label: string }) => ch.label)).toEqual([
      'Site',
      'Instagram',
      'WhatsApp',
      'Pessoalmente',
      'Feira / evento',
    ]);
    expect(r.byPaymentMethod).toEqual([
      { method: 'PIX', salesCount: 2, totalCents: 16000 + 4990 },
      { method: 'CREDIT_CARD', salesCount: 1, totalCents: 4990 },
      { method: 'CASH', salesCount: 1, totalCents: 3000 },
    ]);

    // Caixa: entrou o valor das peças (o frete vai para quem entrega), saiu compra + despesa
    expect(r.cash).toEqual({
      inCents: site + manual,
      purchasesCents: 10500,
      expensesCents: 2500,
      outCents: 13000,
      balanceCents: site + manual - 13000,
    });

    // Um ponto por dia, com o dia 8 no lugar certo (horário de Brasília)
    expect(r.series.grouping).toBe('day');
    expect(r.series.points).toHaveLength(10);
    expect(r.series.points[7]).toEqual({ key: '2026-12-08', siteCents: 8000, manualCents: 0 });
    expect(r.series.points[8]).toEqual({ key: '2026-12-09', siteCents: 0, manualCents: 7990 });
  });

  it('filtra por origem e agrupa por mês em períodos longos', async () => {
    const agent = await admin();
    await reportScenario(agent);

    const manual = (
      await agent.get('/api/admin/reports/sales?from=2026-12-01&to=2026-12-31&source=manual')
    ).body.report;
    expect(manual.totals.salesCount).toBe(4);
    expect(manual.byChannel.some((ch: { key: string }) => ch.key === 'SITE')).toBe(false);
    // O caixa continua considerando tudo
    expect(manual.cash.inCents).toBe(9980 + 8000 + 28980);

    const year = (
      await agent.get('/api/admin/reports/sales?from=2026-01-01&to=2026-12-31&source=site')
    ).body.report;
    expect(year.series.grouping).toBe('month');
    expect(year.series.points).toHaveLength(12);
    expect(year.series.points[10]).toEqual({ key: '2026-11', siteCents: 4990, manualCents: 0 });
    expect(year.totals.salesCount).toBe(3);
  });

  it('período inválido: 400', async () => {
    const agent = await admin();
    expect((await agent.get('/api/admin/reports/sales')).status).toBe(400);
    const backwards = await agent.get('/api/admin/reports/sales?from=2026-12-10&to=2026-12-01');
    expect(backwards.status).toBe(400);
    expect(backwards.body.error.message).toBe('O fim precisa ser depois do início');
    expect((await agent.get('/api/admin/reports/sales?from=2020-01-01&to=2026-12-31')).status).toBe(
      400,
    );
  });

  it('histórico da cliente junta o site e as vendas por fora', async () => {
    const agent = await admin();
    const { maria, joana } = await reportScenario(agent);

    const res = await agent.get(`/api/admin/reports/customer?kind=site&id=${maria.id}`);
    expect(res.status).toBe(200);
    expect(res.body.history).toMatchObject({
      name: 'Usuária Teste',
      salesCount: 4, // 3 pedidos pagos (inclui novembro) + 1 pelo WhatsApp
      totalSpentCents: 9980 + 8000 + 4990 + 4990, // só as peças, sem o frete
      firstPurchaseOn: '2026-11-20',
      lastPurchaseOn: '2026-12-09',
      favoriteProducts: [
        { name: 'Anel Folhas', quantity: 4 },
        { name: 'Colar Pérola', quantity: 1 },
      ],
    });
    expect(res.body.history.purchases[0]).toMatchObject({
      type: 'manual',
      detail: 'WhatsApp',
      totalCents: 4990,
    });

    const store = await agent.get(`/api/admin/reports/customer?kind=store&id=${joana.id}`);
    expect(store.body.history).toMatchObject({ salesCount: 2, totalSpentCents: 19000 });

    const missing = await agent.get(
      '/api/admin/reports/customer?kind=store&id=00000000-0000-4000-8000-000000000000',
    );
    expect(missing.status).toBe(404);
  });
});

describe('datas', () => {
  it('soma dias e conta o período', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(daysBetween('2026-12-01', '2026-12-01')).toBe(1);
    expect(daysBetween('2026-01-01', '2026-12-31')).toBe(365);
  });
});

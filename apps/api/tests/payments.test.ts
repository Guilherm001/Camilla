import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { buildPreferenceBody } from '../src/modules/payments/mercado-pago.js';
import { isPublicOrigin } from '../src/modules/payments/payments.service.js';
import { loggedAgent, prisma, resetDatabase } from './helpers.js';

// O Mercado Pago é SIMULADO: trocamos o fetch por uma função de mentira que
// responde como a API deles e registra o que a nossa API enviou.

beforeEach(resetDatabase);
afterEach(() => vi.restoreAllMocks());
afterAll(() => prisma.$disconnect());

const PREFERENCE = {
  id: '123456-pref-teste',
  init_point: 'https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=123456-pref-teste',
  sandbox_init_point:
    'https://sandbox.mercadopago.com.br/checkout/v1/redirect?pref_id=123456-pref-teste',
};

function mockMercadoPago(response: { status?: number; body?: unknown } = {}) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify(response.body ?? PREFERENCE), {
      status: response.status ?? 201,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
}

/** O que a nossa API mandou para o Mercado Pago na chamada n. */
function sentTo(fetchMock: ReturnType<typeof mockMercadoPago>, n = 0) {
  const [url, init] = fetchMock.mock.calls[n]!;
  return {
    url: String(url),
    headers: init?.headers as Record<string, string>,
    body: JSON.parse(String(init?.body)),
  };
}

async function setup(overrides: { status?: 'PAID'; expiresAt?: Date } = {}) {
  const { agent, user } = await loggedAgent('maria@exemplo.com');
  const category = await prisma.category.create({ data: { name: 'Brincos', slug: 'brincos' } });
  const product = await prisma.product.create({
    data: {
      name: 'Brinco Gota',
      slug: 'brinco-gota',
      description: 'Brinco.',
      priceCents: 5490,
      salePriceCents: 5490,
      categoryId: category.id,
      variants: { create: { sku: 'BRI-GOT-CRIS', color: 'Cristal', stock: 5 } },
    },
    include: { variants: true },
  });
  const order = await prisma.order.create({
    data: {
      userId: user.id,
      status: overrides.status ?? 'AWAITING_PAYMENT',
      expiresAt: overrides.expiresAt ?? new Date(Date.now() + 24 * 60 * 60 * 1000),
      subtotalCents: 10980,
      shippingCents: 1500,
      totalCents: 12480,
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
          variantId: product.variants[0]!.id,
          productName: 'Brinco Gota',
          variantLabel: 'Cristal',
          sku: 'BRI-GOT-CRIS',
          imageUrl: '/uploads/products/brinco.webp',
          unitPriceCents: 5490,
          quantity: 2,
          totalCents: 10980,
        },
      },
    },
  });
  return { agent, order };
}

describe('POST /api/orders/:number/payment', () => {
  it('exige login', async () => {
    expect((await request(app).post('/api/orders/1001/payment')).status).toBe(401);
  });

  it('pedido sem CPF: o Mercado Pago não recebe identificação (pede na hora, se precisar)', async () => {
    const fetchMock = mockMercadoPago();
    const { agent, order } = await setup();
    await prisma.order.update({ where: { id: order.id }, data: { customerCpf: null } });

    expect((await agent.post(`/api/orders/${order.number}/payment`)).status).toBe(200);
    expect(sentTo(fetchMock).body.payer).toEqual({
      name: 'Maria Silva',
      email: 'maria@exemplo.com',
    });
  });

  it('cria o link no Mercado Pago com os dados do pedido e guarda para reaproveitar', async () => {
    const fetchMock = mockMercadoPago();
    const { agent, order } = await setup();

    const res = await agent.post(`/api/orders/${order.number}/payment`);

    expect(res.status).toBe(200);
    // Credencial de teste ("TEST-..."): usa o endereço do ambiente de testes
    expect(res.body).toEqual({ url: PREFERENCE.sandbox_init_point });

    const sent = sentTo(fetchMock);
    expect(sent.url).toBe('https://api.mercadopago.com/checkout/preferences');
    expect(sent.headers.Authorization).toBe(`Bearer ${env.MERCADO_PAGO_ACCESS_TOKEN}`);
    expect(sent.headers['X-Idempotency-Key']).toBeTruthy();
    expect(sent.body).toMatchObject({
      external_reference: order.id,
      items: [
        {
          id: 'BRI-GOT-CRIS',
          title: 'Brinco Gota (Cristal)',
          quantity: 2,
          unit_price: 54.9, // em reais
          currency_id: 'BRL',
        },
      ],
      shipments: { cost: 15 },
      payer: {
        name: 'Maria Silva',
        email: 'maria@exemplo.com',
        identification: { type: 'CPF', number: '52998224725' },
      },
      payment_methods: { excluded_payment_types: [{ id: 'ticket' }, { id: 'atm' }] },
      expires: true,
      expiration_date_to: order.expiresAt!.toISOString(),
      metadata: { order_number: order.number },
    });
    // Em localhost não há endereço de volta nem foto (o Mercado Pago não aceita/acessa)
    expect(sent.body).not.toHaveProperty('back_urls');
    expect(sent.body).not.toHaveProperty('auto_return');
    expect(sent.body.items[0]).not.toHaveProperty('picture_url');

    const saved = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(saved).toMatchObject({
      paymentPreferenceId: PREFERENCE.id,
      paymentUrl: PREFERENCE.sandbox_init_point,
    });

    // Segundo clique em "Pagar": mesmo link, sem chamar o Mercado Pago de novo
    const again = await agent.post(`/api/orders/${order.number}/payment`);
    expect(again.body).toEqual({ url: PREFERENCE.sandbox_init_point });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('pedido de outra pessoa é 404', async () => {
    const fetchMock = mockMercadoPago();
    const { order } = await setup();
    const { agent: other } = await loggedAgent('joana@exemplo.com');

    expect((await other.post(`/api/orders/${order.number}/payment`)).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('pedido que não aguarda pagamento ou fora do prazo é recusado', async () => {
    const fetchMock = mockMercadoPago();
    const paid = await setup({ status: 'PAID' });
    const res = await paid.agent.post(`/api/orders/${paid.order.number}/payment`);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toContain('não está aguardando pagamento');

    await resetDatabase();
    const expired = await setup({ expiresAt: new Date(Date.now() - 1000) });
    const late = await expired.agent.post(`/api/orders/${expired.order.number}/payment`);
    expect(late.status).toBe(409);
    expect(late.body.error.message).toContain('prazo');

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('Mercado Pago com erro: avisa a cliente e não guarda nada', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockMercadoPago({ status: 500, body: { message: 'internal_error' } });
    const { agent, order } = await setup();

    const res = await agent.post(`/api/orders/${order.number}/payment`);

    expect(res.status).toBe(502);
    expect(res.body.error.message).toContain('Mercado Pago');
    const saved = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(saved.paymentUrl).toBeNull();
  });

  it('sem credencial configurada: pagamento online desligado (503)', async () => {
    const fetchMock = mockMercadoPago();
    const { agent, order } = await setup();
    const original = env.MERCADO_PAGO_ACCESS_TOKEN;
    env.MERCADO_PAGO_ACCESS_TOKEN = undefined;
    try {
      const res = await agent.post(`/api/orders/${order.number}/payment`);
      expect(res.status).toBe(503);
      expect(res.body.error.message).toContain('ainda não está disponível');
    } finally {
      env.MERCADO_PAGO_ACCESS_TOKEN = original;
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('Endereço dos avisos (webhook)', () => {
  it('vai no link só quando a API tem endereço público', async () => {
    const fetchMock = mockMercadoPago();
    const { agent, order } = await setup();
    const original = env.API_PUBLIC_URL;
    env.API_PUBLIC_URL = 'https://api.mylla.com.br/';
    try {
      await agent.post(`/api/orders/${order.number}/payment`);
    } finally {
      env.API_PUBLIC_URL = original;
    }
    expect(sentTo(fetchMock).body.notification_url).toBe(
      'https://api.mylla.com.br/api/webhooks/mercadopago',
    );
  });
});

describe('Regras do link de pagamento', () => {
  it('com o site no ar, inclui o endereço de volta e a foto', () => {
    const body = buildPreferenceBody({
      externalReference: 'pedido-1',
      items: [
        {
          id: 'SKU',
          title: 'Anel',
          quantity: 1,
          unitPriceCents: 4990,
          pictureUrl: 'https://mylla.com.br/uploads/a.webp',
        },
      ],
      shippingCents: 0,
      payer: { name: 'Maria', email: 'maria@exemplo.com', cpf: '52998224725' },
      expiresAt: new Date('2026-12-15T15:00:00.000Z'),
      returnUrl: 'https://mylla.com.br/minha-conta/pedidos/1001?pagamento=retorno',
    });
    expect(body).toMatchObject({
      back_urls: {
        success: 'https://mylla.com.br/minha-conta/pedidos/1001?pagamento=retorno',
        pending: 'https://mylla.com.br/minha-conta/pedidos/1001?pagamento=retorno',
        failure: 'https://mylla.com.br/minha-conta/pedidos/1001?pagamento=retorno',
      },
      auto_return: 'approved',
      items: [{ unit_price: 49.9, picture_url: 'https://mylla.com.br/uploads/a.webp' }],
      shipments: { cost: 0 },
    });
  });

  it('reconhece endereços locais (que o Mercado Pago não aceita)', () => {
    expect(isPublicOrigin('http://localhost:5173')).toBe(false);
    expect(isPublicOrigin('http://127.0.0.1:5173')).toBe(false);
    expect(isPublicOrigin('https://mylla.com.br')).toBe(true);
  });
});

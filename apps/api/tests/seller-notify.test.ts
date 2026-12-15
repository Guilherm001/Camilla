import { createHmac } from 'node:crypto';
import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { env, envSchema } from '../src/config/env.js';
import {
  CallMeBotNotifier,
  ConsoleNotifier,
  createSellerNotifier,
  MemoryNotifier,
  seller,
  type SellerNotifier,
} from '../src/lib/seller-notifier.js';
import { newOrderMessage, TEST_MESSAGE } from '../src/modules/notifications/seller-messages.js';
import { createUser, loggedAgent, prisma, resetDatabase } from './helpers.js';

// Nos testes o aviso vai para uma lista em memória (nunca para o WhatsApp de verdade).
let memory: MemoryNotifier;
const original = seller.notifier;

beforeEach(async () => {
  await resetDatabase();
  memory = new MemoryNotifier();
  seller.notifier = memory;
});
afterEach(() => {
  seller.notifier = original;
  vi.restoreAllMocks();
});
afterAll(() => prisma.$disconnect());

/** Espera os avisos "sem esperar" terminarem. */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const failing: SellerNotifier = {
  send: () => Promise.reject(new Error('WhatsApp fora do ar')),
};

// ---------------------------------------------------------------------------
// Texto das mensagens
// ---------------------------------------------------------------------------

describe('mensagem de pedido novo', () => {
  const order = {
    number: 1042,
    totalCents: 9476,
    shippingService: 'PAC',
    shippingPending: false,
    couponCode: null,
    customer: { name: '  Maria Clara Souza ' },
    items: [{ quantity: 2 }, { quantity: 1 }],
  } as unknown as Parameters<typeof newOrderMessage>[0];

  it('traz número, primeiro nome, peças, valor e o link do painel', () => {
    const text = newOrderMessage(order, 'https://loja.exemplo');
    expect(text).toContain('*Novo pedido #1042!*');
    expect(text).toContain('Maria · 3 peças · *R$\u00a094,76*');
    expect(text).toContain('Entrega: PAC');
    expect(text).toContain('Ver no painel: https://loja.exemplo/admin/pedidos/1042');
    expect(text).not.toContain('Clara');
    expect(text).not.toMatch(/motoboy|cupom/i);
  });

  it('motoboy e cupom aparecem quando existem', () => {
    const text = newOrderMessage(
      {
        ...order,
        shippingService: 'Motoboy / Uber',
        shippingPending: true,
        couponCode: 'BEMVINDA',
        items: [{ quantity: 1 }],
      } as typeof order,
      'https://loja.exemplo',
    );
    expect(text).toContain('1 peça · *R$\u00a094,76* (sem o frete)');
    expect(text).toContain('Cupom: BEMVINDA');
    expect(text).toContain('🛵 Motoboy: informe o valor do frete');
  });
});

// ---------------------------------------------------------------------------
// Pedido novo
// ---------------------------------------------------------------------------

async function setupOrder() {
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
  const { agent, user } = await loggedAgent('maria@exemplo.com');
  await prisma.user.update({
    where: { id: user.id },
    data: { name: 'Maria Silva', cpf: '52998224725' },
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
    },
  });
  const place = () =>
    agent.post('/api/orders').send({
      items: [{ variantId: product.variants[0]!.id, quantity: 2 }],
      addressId: address.id,
      shippingOptionId: 'fixo',
      expectedTotalCents: 9980 + 1500,
    });
  return { place };
}

describe('aviso de pedido novo', () => {
  it('a vendedora recebe o aviso, sem CPF nem endereço', async () => {
    const { place } = await setupOrder();
    const res = await place();
    expect(res.status).toBe(201);
    await flush();

    expect(memory.sent).toHaveLength(1);
    const text = memory.sent[0]!;
    expect(text).toContain(`*Novo pedido #${res.body.order.number}!*`);
    expect(text).toContain('Maria · 2 peças · *R$\u00a0114,80*');
    expect(text).toContain(`${env.WEB_ORIGIN}/admin/pedidos/${res.body.order.number}`);
    expect(text).not.toMatch(/Silva|52998224725|529\.982|Paulista|01310/);
  });

  it('se o WhatsApp falhar, o pedido é criado mesmo assim', async () => {
    seller.notifier = failing;
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { place } = await setupOrder();

    const res = await place();
    await flush();

    expect(res.status).toBe(201);
    expect(await prisma.order.count()).toBe(1);
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining('não foi possível avisar a vendedora'),
      'WhatsApp fora do ar',
    );
  });

  it('aviso desligado: o pedido funciona normalmente', async () => {
    seller.notifier = null;
    const { place } = await setupOrder();
    expect((await place()).status).toBe(201);
  });
});

// ---------------------------------------------------------------------------
// Pagamento (Mercado Pago simulado)
// ---------------------------------------------------------------------------

function notifyPayment(paymentId: string) {
  const requestId = `req-${paymentId}`;
  const ts = '1704908010';
  const hash = createHmac('sha256', env.MERCADO_PAGO_WEBHOOK_SECRET!)
    .update(`id:${paymentId};request-id:${requestId};ts:${ts};`)
    .digest('hex');
  return request(app)
    .post(`/api/webhooks/mercadopago?data.id=${paymentId}&type=payment`)
    .set('x-request-id', requestId)
    .set('x-signature', `ts=${ts},v1=${hash}`)
    .send({ action: 'payment.updated', type: 'payment', data: { id: paymentId } });
}

async function awaitingOrder() {
  const user = await createUser({ email: 'maria@exemplo.com' });
  return prisma.order.create({
    data: {
      userId: user.id,
      status: 'AWAITING_PAYMENT',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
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
    },
  });
}

function mockPayment(orderId: string, amount: number) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    Response.json({
      id: 9001,
      status: 'approved',
      status_detail: 'accredited',
      payment_method_id: 'pix',
      transaction_amount: amount,
      currency_id: 'BRL',
      date_approved: '2026-12-14T18:30:00.000-03:00',
      external_reference: orderId,
    }),
  );
}

describe('aviso de pagamento', () => {
  it('pagamento aprovado avisa uma vez só, mesmo com avisos repetidos', async () => {
    const order = await awaitingOrder();
    mockPayment(order.id, 124.8);

    await notifyPayment('9001');
    await notifyPayment('9001');
    await notifyPayment('9001');
    await flush();

    expect(memory.sent).toHaveLength(1);
    expect(memory.sent[0]).toContain('💰 *Pagamento aprovado!*');
    expect(memory.sent[0]).toContain(`Pedido #${order.number} · R$\u00a0124,80`);
  });

  it('valor diferente: pede conferência, também uma vez só', async () => {
    const order = await awaitingOrder();
    mockPayment(order.id, 10);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await notifyPayment('9001');
    await notifyPayment('9001');
    await flush();

    expect(memory.sent).toHaveLength(1);
    expect(memory.sent[0]).toContain('⚠️ *Pagamento para conferir*');
    expect(memory.sent[0]).toContain(`#${order.number}`);
  });
});

// ---------------------------------------------------------------------------
// Painel: situação e mensagem de teste
// ---------------------------------------------------------------------------

describe('/api/admin/notifications', () => {
  it('só para o admin', async () => {
    expect((await request(app).get('/api/admin/notifications')).status).toBe(401);
    expect((await request(app).post('/api/admin/notifications/test')).status).toBe(401);
    const { agent } = await loggedAgent('cliente@exemplo.com');
    expect((await agent.get('/api/admin/notifications')).status).toBe(403);
    expect((await agent.post('/api/admin/notifications/test')).status).toBe(403);
    expect(memory.sent).toEqual([]);
  });

  it('mostra se está ligado e manda a mensagem de teste', async () => {
    const { agent } = await loggedAgent('admin@exemplo.com', 'ADMIN');
    expect((await agent.get('/api/admin/notifications')).body).toEqual({
      whatsapp: true,
      simulated: false,
    });

    const res = await agent.post('/api/admin/notifications/test');
    expect(res.status).toBe(200);
    expect(memory.sent).toEqual([TEST_MESSAGE]);
  });

  it('desligado: 409; WhatsApp recusou: 502', async () => {
    const { agent } = await loggedAgent('admin@exemplo.com', 'ADMIN');

    seller.notifier = null;
    expect((await agent.get('/api/admin/notifications')).body).toEqual({
      whatsapp: false,
      simulated: false,
    });
    const off = await agent.post('/api/admin/notifications/test');
    expect(off.status).toBe(409);
    expect(off.body.error.message).toMatch(/não está configurado/);

    seller.notifier = failing;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = await agent.post('/api/admin/notifications/test');
    expect(broken.status).toBe(502);
    expect(broken.body.error.message).toMatch(/CallMeBot/);
  });
});

// ---------------------------------------------------------------------------
// CallMeBot e configuração
// ---------------------------------------------------------------------------

describe('CallMeBot', () => {
  it('chama o endereço certo com o texto codificado', async () => {
    const fetchFn = vi.fn(async () => new Response('Message queued. You will receive it soon.'));
    await new CallMeBotNotifier('5511999998888', 'abc123', fetchFn).send('Oi & tchau 💖');

    const url = new URL(String((fetchFn.mock.calls[0] as unknown[])[0]));
    expect(url.origin + url.pathname).toBe('https://api.callmebot.com/whatsapp.php');
    expect(url.searchParams.get('phone')).toBe('5511999998888');
    expect(url.searchParams.get('text')).toBe('Oi & tchau 💖');
    expect(url.searchParams.get('apikey')).toBe('abc123');
  });

  it('erro na resposta vira erro (mesmo com status 200)', async () => {
    const notifier = (body: string, status = 200) =>
      new CallMeBotNotifier('5511999998888', 'abc', async () => new Response(body, { status }));
    await expect(notifier('<p>APIKey is invalid</p>').send('x')).rejects.toThrow(/invalid/);
    await expect(notifier('ERROR: phone not activated').send('x')).rejects.toThrow();
    await expect(notifier('ok', 500).send('x')).rejects.toThrow(/500/);
  });

  it('escolhe o aviso certo para cada ambiente', () => {
    const keys = { phone: '5511999998888', apiKey: 'abc' };
    expect(createSellerNotifier({ nodeEnv: 'test', ...keys })).toBeInstanceOf(MemoryNotifier);
    expect(createSellerNotifier({ nodeEnv: 'production', ...keys })).toBeInstanceOf(
      CallMeBotNotifier,
    );
    expect(createSellerNotifier({ nodeEnv: 'development', ...keys })).toBeInstanceOf(
      CallMeBotNotifier,
    );
    expect(createSellerNotifier({ nodeEnv: 'development' })).toBeInstanceOf(ConsoleNotifier);
    expect(createSellerNotifier({ nodeEnv: 'production' })).toBeNull();
  });

  it('variáveis: número com 55 e as duas juntas', () => {
    const base = {
      DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
      JWT_SECRET: 'um-segredo-aleatorio-bem-comprido-com-mais-de-32',
      WEB_ORIGIN: 'http://localhost:5173',
    };
    const ok = envSchema.safeParse({
      ...base,
      SELLER_WHATSAPP: '+55 (11) 99999-8888',
      CALLMEBOT_API_KEY: '123456',
    });
    expect(ok.success && ok.data.SELLER_WHATSAPP).toBe('5511999998888');

    expect(
      envSchema.safeParse({ ...base, SELLER_WHATSAPP: '11999998888', CALLMEBOT_API_KEY: '1234' })
        .success,
    ).toBe(false);
    expect(envSchema.safeParse({ ...base, SELLER_WHATSAPP: '5511999998888' }).success).toBe(false);
    expect(envSchema.safeParse({ ...base, CALLMEBOT_API_KEY: '123456' }).success).toBe(false);
    expect(
      envSchema.safeParse({ ...base, SELLER_WHATSAPP: '', CALLMEBOT_API_KEY: '' }).success,
    ).toBe(true);
  });
});

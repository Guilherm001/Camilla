import { createHmac } from 'node:crypto';
import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { toPaymentStatus } from '../src/modules/payments/payments.service.js';
import { buildManifest, isValidSignature } from '../src/modules/payments/webhook-signature.js';
import { createUser, prisma, resetDatabase } from './helpers.js';

// O Mercado Pago é SIMULADO: o fetch devolve o pagamento que cada teste define.

beforeEach(resetDatabase);
afterEach(() => vi.restoreAllMocks());
afterAll(() => prisma.$disconnect());

const SECRET = env.MERCADO_PAGO_WEBHOOK_SECRET!;

/** Assina como o Mercado Pago (HMAC-SHA256 em hexadecimal do texto abaixo). */
function signature(dataId: string, requestId: string, ts = '1704908010') {
  const hash = createHmac('sha256', SECRET)
    .update(`id:${dataId};request-id:${requestId};ts:${ts};`)
    .digest('hex');
  return `ts=${ts},v1=${hash}`;
}

/** Manda um aviso de pagamento assinado, como o Mercado Pago faria. */
function notify(paymentId: string, options: { signature?: string; type?: string } = {}) {
  const requestId = `req-${paymentId}`;
  return request(app)
    .post(`/api/webhooks/mercadopago?data.id=${paymentId}&type=${options.type ?? 'payment'}`)
    .set('x-request-id', requestId)
    .set('x-signature', options.signature ?? signature(paymentId, requestId))
    .send({ action: 'payment.updated', type: options.type ?? 'payment', data: { id: paymentId } });
}

/** O Mercado Pago simulado: responde GET /v1/payments/:id com estes pagamentos. */
function mockPayments(payments: Record<string, object>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const id = String(input).split('/v1/payments/')[1] ?? '';
    const payment = payments[id];
    return payment
      ? Response.json(payment)
      : Response.json({ message: 'Payment not found' }, { status: 404 });
  });
}

async function createOrder(status: 'AWAITING_PAYMENT' | 'CANCELED' = 'AWAITING_PAYMENT') {
  const user = await createUser({ email: 'maria@exemplo.com' });
  return prisma.order.create({
    data: {
      userId: user.id,
      status,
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

const mpPayment = (orderId: string, over: object = {}) => ({
  id: 9001,
  status: 'approved',
  status_detail: 'accredited',
  payment_method_id: 'pix',
  payment_type_id: 'bank_transfer',
  transaction_amount: 124.8,
  currency_id: 'BRL',
  date_approved: '2026-12-14T18:30:00.000-03:00',
  external_reference: orderId,
  ...over,
});

describe('assinatura do aviso', () => {
  it('confere com o formato do Mercado Pago', () => {
    // Exemplo calculado à mão, sem usar o nosso código
    const hash = createHmac('sha256', 'segredo')
      .update('id:123;request-id:abc;ts:1704908010;')
      .digest('hex');
    expect(
      isValidSignature({
        signatureHeader: `ts=1704908010,v1=${hash}`,
        requestId: 'abc',
        dataId: '123',
        secret: 'segredo',
      }),
    ).toBe(true);
    // Qualquer parte trocada invalida
    const base = {
      signatureHeader: `ts=1704908010,v1=${hash}`,
      requestId: 'abc',
      secret: 'segredo',
    };
    expect(isValidSignature({ ...base, dataId: '124' })).toBe(false);
    expect(isValidSignature({ ...base, dataId: '123', secret: 'outro' })).toBe(false);
    expect(
      isValidSignature({ ...base, dataId: '123', signatureHeader: `ts=1704908011,v1=${hash}` }),
    ).toBe(false);
    expect(isValidSignature({ ...base, dataId: '123', signatureHeader: undefined })).toBe(false);
    expect(isValidSignature({ ...base, dataId: '123', signatureHeader: 'v1=abc' })).toBe(false);
  });

  it('partes sem valor ficam fora do texto assinado', () => {
    expect(buildManifest('123', undefined, '1')).toBe('id:123;ts:1;');
    expect(buildManifest(undefined, 'abc', '1')).toBe('request-id:abc;ts:1;');
  });
});

describe('POST /api/webhooks/mercadopago', () => {
  it('sem assinatura válida: 401 e nada é consultado', async () => {
    const fetchMock = mockPayments({});
    expect((await notify('9001', { signature: 'ts=1,v1=falso' })).status).toBe(401);
    const unsigned = await request(app)
      .post('/api/webhooks/mercadopago?data.id=9001&type=payment')
      .send({ type: 'payment', data: { id: '9001' } });
    expect(unsigned.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('pagamento aprovado: registra e marca o pedido como pago', async () => {
    const order = await createOrder();
    const fetchMock = mockPayments({ '9001': mpPayment(order.id) });

    const res = await notify('9001');

    expect(res.status).toBe(200);
    expect(String(fetchMock.mock.calls[0]![0])).toBe(
      'https://api.mercadopago.com/v1/payments/9001',
    );
    const saved = await prisma.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { payments: true },
    });
    expect(saved.status).toBe('PAID');
    expect(saved.paidAt?.toISOString()).toBe('2026-12-14T21:30:00.000Z');
    expect(await prisma.orderEvent.findMany({ where: { orderId: order.id } })).toEqual([
      expect.objectContaining({
        status: 'PAID',
        note: 'Pagamento aprovado pelo Mercado Pago (pix).',
        actorId: null,
      }),
    ]);
    expect(saved.payments).toEqual([
      expect.objectContaining({
        providerPaymentId: '9001',
        status: 'APPROVED',
        statusDetail: 'accredited',
        method: 'pix',
        amountCents: 12480,
      }),
    ]);
  });

  it('aviso repetido não muda nada (nem duplica o pagamento)', async () => {
    const order = await createOrder();
    mockPayments({ '9001': mpPayment(order.id) });

    await notify('9001');
    const first = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect((await notify('9001')).status).toBe(200);
    expect((await notify('9001')).status).toBe(200);

    const saved = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(saved.paidAt).toEqual(first.paidAt);
    expect(await prisma.payment.count()).toBe(1);
  });

  it('cartão recusado e depois Pix aprovado: duas tentativas, pedido pago', async () => {
    const order = await createOrder();
    mockPayments({
      '9001': mpPayment(order.id, {
        id: 9001,
        status: 'rejected',
        status_detail: 'cc_rejected_insufficient_amount',
        payment_method_id: 'visa',
        date_approved: null,
      }),
      '9002': mpPayment(order.id, { id: 9002 }),
    });

    await notify('9001');
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe(
      'AWAITING_PAYMENT',
    );
    await notify('9002');

    const saved = await prisma.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { payments: { orderBy: { providerPaymentId: 'asc' } } },
    });
    expect(saved.status).toBe('PAID');
    expect(saved.payments.map((p) => [p.method, p.status])).toEqual([
      ['visa', 'REJECTED'],
      ['pix', 'APPROVED'],
    ]);
  });

  it('Pix gerado e ainda não pago: fica pendente', async () => {
    const order = await createOrder();
    mockPayments({ '9001': mpPayment(order.id, { status: 'pending', date_approved: null }) });

    await notify('9001');

    const saved = await prisma.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { payments: true },
    });
    expect(saved.status).toBe('AWAITING_PAYMENT');
    expect(saved.payments[0]!.status).toBe('PENDING');
  });

  it('valor pago diferente do pedido: não marca como pago sozinho', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const order = await createOrder();
    mockPayments({ '9001': mpPayment(order.id, { transaction_amount: 1 }) });

    expect((await notify('9001')).status).toBe(200);

    const saved = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(saved.status).toBe('AWAITING_PAYMENT');
    expect(await prisma.payment.count()).toBe(1); // a tentativa fica registrada para o admin
  });

  it('pago depois de cancelado: o pedido continua cancelado (o admin decide)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const order = await createOrder('CANCELED');
    mockPayments({ '9001': mpPayment(order.id) });

    expect((await notify('9001')).status).toBe(200);

    const saved = await prisma.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { payments: true },
    });
    expect(saved.status).toBe('CANCELED');
    expect(saved.payments[0]!.status).toBe('APPROVED');
  });

  it('pagamento que não é de um pedido nosso é ignorado', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    mockPayments({ '9001': mpPayment('00000000-0000-4000-8000-000000000000') });
    expect((await notify('9001')).status).toBe(200);
    expect(await prisma.payment.count()).toBe(0);
  });

  it('avisos de outros tipos são confirmados sem consultar nada', async () => {
    const fetchMock = mockPayments({});
    expect((await notify('9001', { type: 'merchant_order' })).status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('Mercado Pago fora do ar: responde erro para ele tentar de novo', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const order = await createOrder();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('erro', { status: 500 }));

    expect((await notify('9001')).status).toBe(502);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe(
      'AWAITING_PAYMENT',
    );
  });

  it('sem a assinatura secreta configurada, recusa todos os avisos', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const original = env.MERCADO_PAGO_WEBHOOK_SECRET;
    env.MERCADO_PAGO_WEBHOOK_SECRET = undefined;
    try {
      expect((await notify('9001')).status).toBe(503);
    } finally {
      env.MERCADO_PAGO_WEBHOOK_SECRET = original;
    }
  });
});

describe('situações do Mercado Pago', () => {
  it('são traduzidas para as nossas', () => {
    expect(toPaymentStatus('approved')).toBe('APPROVED');
    expect(toPaymentStatus('rejected')).toBe('REJECTED');
    expect(toPaymentStatus('cancelled')).toBe('CANCELED');
    expect(toPaymentStatus('refunded')).toBe('REFUNDED');
    expect(toPaymentStatus('charged_back')).toBe('CHARGED_BACK');
    for (const open of ['pending', 'authorized', 'in_process', 'in_mediation', 'novidade']) {
      expect(toPaymentStatus(open)).toBe('PENDING');
    }
  });
});

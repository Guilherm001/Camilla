import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { Prisma } from '../src/generated/prisma/client.js';
import { createUser, prisma, resetDatabase } from './helpers.js';

// Regras do modelo de pagamentos (passo 1 da etapa 3). A integração com o
// Mercado Pago chega nos próximos passos; aqui os registros são criados direto no banco.

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

async function createOrder() {
  const user = await createUser({ email: 'maria@exemplo.com' });
  return prisma.order.create({
    data: {
      userId: user.id,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      subtotalCents: 4990,
      shippingCents: 1500,
      totalCents: 6490,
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

describe('Pagamentos (modelo)', () => {
  it('um pedido pode ter várias tentativas (cartão recusado, depois Pix aprovado)', async () => {
    const order = await createOrder();
    await prisma.payment.create({
      data: {
        orderId: order.id,
        providerPaymentId: '1001',
        status: 'REJECTED',
        statusDetail: 'cc_rejected_insufficient_amount',
        method: 'credit_card',
        amountCents: 6490,
      },
    });
    await prisma.payment.create({
      data: {
        orderId: order.id,
        providerPaymentId: '1002',
        status: 'APPROVED',
        method: 'pix',
        amountCents: 6490,
        approvedAt: new Date(),
      },
    });

    const saved = await prisma.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { payments: { orderBy: { providerPaymentId: 'asc' } } },
    });
    expect(saved.payments.map((p) => [p.method, p.status])).toEqual([
      ['credit_card', 'REJECTED'],
      ['pix', 'APPROVED'],
    ]);
    expect(saved.payments[0]!.provider).toBe('MERCADO_PAGO');
  });

  it('o mesmo pagamento do Mercado Pago nunca é gravado duas vezes', async () => {
    const order = await createOrder();
    const data = {
      orderId: order.id,
      providerPaymentId: '555',
      status: 'PENDING' as const,
      amountCents: 6490,
    };
    await prisma.payment.create({ data });

    const duplicate = prisma.payment.create({ data });
    await expect(duplicate).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    await expect(duplicate).rejects.toMatchObject({ code: 'P2002' });
  });

  it('o pedido nasce sem data de pagamento nem de cancelamento', async () => {
    const order = await createOrder();
    expect(order).toMatchObject({ status: 'AWAITING_PAYMENT', paidAt: null, canceledAt: null });
    expect(order.expiresAt!.getTime()).toBeGreaterThan(Date.now());
  });
});

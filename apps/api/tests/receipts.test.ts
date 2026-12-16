import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { paymentMethodLabel } from '../src/modules/receipts/receipts.service.js';
import { createUser, loggedAgent, prisma, resetDatabase } from './helpers.js';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

async function product() {
  const category = await prisma.category.create({ data: { name: 'Anéis', slug: 'aneis' } });
  return prisma.product.create({
    data: {
      name: 'Anel Folhas',
      slug: 'anel-folhas',
      description: 'Anel.',
      priceCents: 4990,
      salePriceCents: 4990,
      categoryId: category.id,
      variants: { create: { sku: 'ANE', color: 'Dourado', stock: 10 } },
    },
    include: { variants: true },
  });
}

describe('comprovantes', () => {
  it('só o admin vê', async () => {
    expect((await request(app).get('/api/admin/receipts/order/1001')).status).toBe(401);
    const { agent } = await loggedAgent('cliente@exemplo.com');
    expect((await agent.get('/api/admin/receipts/order/1001')).status).toBe(403);
  });

  it('pedido do site: cliente, endereço, itens, cupom, frete e pagamento', async () => {
    const { agent } = await loggedAgent('admin@exemplo.com', 'ADMIN');
    const p = await product();
    const maria = await createUser({ email: 'maria@exemplo.com' });
    const order = await prisma.order.create({
      data: {
        userId: maria.id,
        status: 'SHIPPED',
        paidAt: new Date('2026-12-10T15:00:00-03:00'),
        createdAt: new Date('2026-12-09T22:30:00-03:00'),
        subtotalCents: 9980,
        discountCents: 998,
        couponCode: 'NATAL10',
        shippingCents: 1894,
        shippingService: 'Correios PAC',
        totalCents: 10876,
        trackingCode: 'AB123456789BR',
        customerName: 'Maria Silva',
        customerEmail: 'maria@exemplo.com',
        customerCpf: '52998224725',
        customerPhone: '11988887777',
        shipCep: '01310100',
        shipStreet: 'Avenida Paulista',
        shipNumber: '1000',
        shipComplement: 'Apto 12',
        shipDistrict: 'Bela Vista',
        shipCity: 'São Paulo',
        shipState: 'SP',
        items: {
          create: {
            productId: p.id,
            variantId: p.variants[0]!.id,
            productName: 'Anel Folhas',
            variantLabel: 'Dourado',
            sku: 'ANE',
            unitPriceCents: 4990,
            quantity: 2,
            totalCents: 9980,
          },
        },
        payments: {
          create: {
            providerPaymentId: '1',
            status: 'APPROVED',
            method: 'visa',
            amountCents: 10876,
            approvedAt: new Date('2026-12-10T15:00:00-03:00'),
          },
        },
      },
    });

    const res = await agent.get(`/api/admin/receipts/order/${order.number}`);
    expect(res.status).toBe(200);
    expect(res.body.receipt).toEqual({
      kind: 'order',
      title: `Pedido #${order.number}`,
      number: order.number,
      date: '2026-12-09',
      status: { tone: 'paid', label: 'Pago · Enviado' },
      paidOn: '2026-12-10',
      paymentMethod: 'Cartão de crédito',
      channel: 'Site',
      customer: {
        name: 'Maria Silva',
        phone: '11988887777',
        email: 'maria@exemplo.com',
        cpfMasked: '***.982.247-**',
        instagram: null,
      },
      address: ['Avenida Paulista, 1000 - Apto 12', 'Bela Vista - São Paulo/SP', 'CEP 01310-100'],
      items: [
        {
          name: 'Anel Folhas',
          variantLabel: 'Dourado',
          quantity: 2,
          unitPriceCents: 4990,
          totalCents: 9980,
        },
      ],
      subtotalCents: 9980,
      discountCents: 998,
      discountLabel: 'Cupom NATAL10',
      shippingCents: 1894,
      shippingLabel: 'Correios PAC',
      shippingPending: false,
      totalCents: 10876,
      trackingCode: 'AB123456789BR',
    });
    // CPF inteiro nunca sai
    expect(JSON.stringify(res.body)).not.toContain('52998224725');

    expect((await agent.get('/api/admin/receipts/order/999999')).status).toBe(404);
    expect((await agent.get('/api/admin/receipts/order/abc')).status).toBe(404);
  });

  it('venda por fora: dados da ficha da cliente, canal e forma de pagamento', async () => {
    const { agent } = await loggedAgent('admin@exemplo.com', 'ADMIN');
    const p = await product();
    const joana = (
      await agent
        .post('/api/admin/store-customers')
        .send({ name: 'Joana Lima', phone: '11977776666', instagram: '@joana' })
    ).body.customer;
    const sale = (
      await agent.post('/api/admin/manual-sales').send({
        customer: { kind: 'store', id: joana.id },
        channel: 'INSTAGRAM',
        paymentMethod: 'CASH',
        soldOn: '2026-12-14',
        items: [
          { variantId: p.variants[0]!.id, quantity: 1, unitPriceCents: 4500 },
          { name: 'Embalagem presente', quantity: 1, unitPriceCents: 500 },
        ],
        discountCents: 500,
        shippingCents: 1000,
      })
    ).body.sale;

    const res = await agent.get(`/api/admin/receipts/sale/${sale.id}`);
    expect(res.body.receipt).toMatchObject({
      kind: 'sale',
      title: `Venda nº ${sale.number}`,
      date: '2026-12-14',
      status: { tone: 'paid', label: 'Pago' },
      paymentMethod: 'Dinheiro',
      channel: 'Instagram',
      customer: { name: 'Joana Lima', phone: '11977776666', instagram: 'joana', cpfMasked: null },
      address: null,
      discountLabel: 'Desconto',
      shippingLabel: 'Entrega',
      totalCents: 5500,
    });
    expect(res.body.receipt.items).toHaveLength(2);
    expect((await agent.get('/api/admin/receipts/sale/nao-existe')).status).toBe(404);
  });

  it('traduz a forma de pagamento do Mercado Pago', () => {
    expect(paymentMethodLabel('pix')).toBe('Pix');
    expect(paymentMethodLabel('master')).toBe('Cartão de crédito');
    expect(paymentMethodLabel('debvisa')).toBe('Cartão de débito');
    expect(paymentMethodLabel('bolbradesco')).toBe('Boleto');
    expect(paymentMethodLabel('account_money')).toBe('Saldo Mercado Pago');
    expect(paymentMethodLabel(null)).toBeNull();
  });
});

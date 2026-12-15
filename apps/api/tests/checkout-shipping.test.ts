import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import { clearShippingCache } from '../src/modules/shipping/shipping.service.js';
import { loggedAgent, prisma, resetDatabase } from './helpers.js';

beforeEach(async () => {
  await resetDatabase();
  clearShippingCache();
});
afterEach(() => vi.restoreAllMocks());
afterAll(() => prisma.$disconnect());

/** Anel de R$ 49,90 (30 g), estoque 5, e uma cliente logada com endereço e CPF. */
async function setup() {
  const category = await prisma.category.create({ data: { name: 'Anéis', slug: 'aneis' } });
  const product = await prisma.product.create({
    data: {
      name: 'Anel Solitário',
      slug: 'anel-solitario',
      description: 'Anel.',
      priceCents: 4990,
      salePriceCents: 4990,
      weightGrams: 30,
      categoryId: category.id,
      variants: { create: { sku: 'ANE-SOL-DOUR', color: 'Dourado', stock: 5 } },
    },
    include: { variants: true },
  });
  const { agent, user } = await loggedAgent('maria@exemplo.com');
  await prisma.user.update({ where: { id: user.id }, data: { cpf: '52998224725' } });
  const address = await prisma.address.create({
    data: {
      userId: user.id,
      cep: '20040020',
      street: 'Avenida Rio Branco',
      number: '1',
      district: 'Centro',
      city: 'Rio de Janeiro',
      state: 'RJ',
      isDefault: true,
    },
  });
  const variantId = product.variants[0]!.id;
  const checkout = (body: Record<string, unknown>) =>
    agent.post('/api/orders').send({
      items: [{ variantId, quantity: 2 }],
      addressId: address.id,
      ...body,
    });
  return { variantId, checkout };
}

const stockOf = async (id: string) =>
  (await prisma.productVariant.findUniqueOrThrow({ where: { id } })).stock;

const pac = {
  id: 1,
  name: 'PAC',
  custom_price: '22.40',
  custom_delivery_range: { min: 5, max: 8 },
  company: { name: 'Correios' },
};
const sedex = {
  id: 2,
  name: 'SEDEX',
  custom_price: '41.90',
  custom_delivery_range: { min: 2, max: 3 },
  company: { name: 'Correios' },
};

/** Liga o Melhor Envio só durante o teste (credenciais FALSAS; a API deles é simulada). */
async function withMelhorEnvio(run: () => Promise<void>) {
  const saved = {
    MELHOR_ENVIO_TOKEN: env.MELHOR_ENVIO_TOKEN,
    STORE_CEP: env.STORE_CEP,
    MELHOR_ENVIO_CONTACT_EMAIL: env.MELHOR_ENVIO_CONTACT_EMAIL,
  };
  Object.assign(env, {
    MELHOR_ENVIO_TOKEN: 'token-falso-do-melhor-envio-para-testes',
    STORE_CEP: '01001000',
    MELHOR_ENVIO_CONTACT_EMAIL: 'contato@exemplo.com',
  });
  try {
    await run();
  } finally {
    Object.assign(env, saved);
  }
}

const mockMelhorEnvio = (body: unknown, status = 200) =>
  vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => new Response(JSON.stringify(body), { status }));

const SUBTOTAL = 2 * 4990;

describe('checkout sem o Melhor Envio (frete fixo)', () => {
  it('sem escolher frete, usa o frete padrão', async () => {
    const { checkout } = await setup();
    const res = await checkout({ expectedTotalCents: SUBTOTAL + 1500 });

    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({
      shippingCents: 1500,
      totalCents: SUBTOTAL + 1500,
      shippingService: 'Frete padrão',
      shippingDays: null,
    });
  });

  it('aceita a opção "fixo" e recusa opções do Melhor Envio', async () => {
    const { checkout } = await setup();
    expect(
      (await checkout({ shippingOptionId: 'fixo', expectedTotalCents: SUBTOTAL + 1500 })).status,
    ).toBe(201);
    expect(
      (await checkout({ shippingOptionId: 'me-1', expectedTotalCents: SUBTOTAL + 2240 })).status,
    ).toBe(409);
  });
});

describe('checkout com o Melhor Envio', () => {
  it('cobra o frete escolhido e grava o serviço e o prazo no pedido', async () => {
    const { checkout, variantId } = await setup();
    await withMelhorEnvio(async () => {
      const fetchMock = mockMelhorEnvio([pac, sedex]);

      const res = await checkout({ shippingOptionId: 'me-2', expectedTotalCents: SUBTOTAL + 4190 });

      expect(res.status).toBe(201);
      expect(res.body.order).toMatchObject({
        shippingCents: 4190,
        totalCents: SUBTOTAL + 4190,
        shippingService: 'Correios SEDEX',
        shippingDays: { min: 3, max: 4 }, // 2 a 3 dias + 1 de preparo
      });
      // Cotou para o CEP do endereço de entrega
      const body = JSON.parse(fetchMock.mock.calls[0]![1]!.body as string);
      expect(body.to.postal_code).toBe('20040020');
      expect(await stockOf(variantId)).toBe(3);
    });
  });

  it('exige escolher o frete', async () => {
    const { checkout } = await setup();
    await withMelhorEnvio(async () => {
      mockMelhorEnvio([pac, sedex]);
      const res = await checkout({ expectedTotalCents: SUBTOTAL + 2240 });
      expect(res.status).toBe(400);
      expect(res.body.error.fields.shippingOptionId).toBeDefined();
    });
  });

  it('o total precisa incluir o frete escolhido (navegador não decide o preço)', async () => {
    const { checkout, variantId } = await setup();
    await withMelhorEnvio(async () => {
      mockMelhorEnvio([pac, sedex]);
      // Escolheu SEDEX mas mandou o total com o preço do PAC
      const res = await checkout({ shippingOptionId: 'me-2', expectedTotalCents: SUBTOTAL + 2240 });
      expect(res.status).toBe(409);
      expect(await stockOf(variantId)).toBe(5);
      expect(await prisma.order.count()).toBe(0);
    });
  });

  it('opção que deixou de existir: 409 pedindo para escolher de novo', async () => {
    const { checkout } = await setup();
    await withMelhorEnvio(async () => {
      mockMelhorEnvio([pac]); // o SEDEX não atende mais este CEP
      const res = await checkout({ shippingOptionId: 'me-2', expectedTotalCents: SUBTOTAL + 4190 });
      expect(res.status).toBe(409);
      expect(res.body.error.message).toMatch(/Escolha o frete de novo/);
    });
  });

  it('a partir de R$ 199 o frete sai grátis (qualquer opção)', async () => {
    const { checkout } = await setup();
    await prisma.product.updateMany({ data: { priceCents: 10_000, salePriceCents: 10_000 } });
    await withMelhorEnvio(async () => {
      mockMelhorEnvio([pac, sedex]);
      const res = await checkout({ shippingOptionId: 'me-1', expectedTotalCents: 20_000 });
      expect(res.status).toBe(201);
      expect(res.body.order).toMatchObject({ shippingCents: 0, shippingService: 'Correios PAC' });
    });
  });

  it('Melhor Envio fora do ar: 502 e nada é gravado', async () => {
    const { checkout, variantId } = await setup();
    await withMelhorEnvio(async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      mockMelhorEnvio({ message: 'erro' }, 500);
      const res = await checkout({ shippingOptionId: 'me-1', expectedTotalCents: SUBTOTAL + 2240 });
      expect(res.status).toBe(502);
      expect(await stockOf(variantId)).toBe(5);
      expect(await prisma.order.count()).toBe(0);
    });
  });
});

import request from 'supertest';
import { DEFAULT_STORE_SETTINGS } from '@loja/shared';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { parseCalculateResponse } from '../src/modules/shipping/melhor-envio.js';
import { clearShippingCache } from '../src/modules/shipping/shipping.service.js';
import {
  applyFreeShipping,
  fixedShippingOption,
  packageWeightGrams,
  toShippingOptions,
} from '../src/modules/shipping/shipping.rules.js';
import { prisma, resetDatabase } from './helpers.js';

beforeEach(async () => {
  await resetDatabase();
  clearShippingCache();
});
afterEach(() => vi.restoreAllMocks());
afterAll(() => prisma.$disconnect());

/** Anel de R$ 49,90, 30 g cada, com estoque 5. */
async function createVariant(over: { priceCents?: number } = {}) {
  const category = await prisma.category.create({ data: { name: 'Anéis', slug: 'aneis' } });
  const priceCents = over.priceCents ?? 4990;
  const product = await prisma.product.create({
    data: {
      name: 'Anel Solitário',
      slug: 'anel-solitario',
      description: 'Anel.',
      priceCents,
      salePriceCents: priceCents,
      weightGrams: 30,
      categoryId: category.id,
      variants: { create: { sku: 'ANE-SOL-DOUR', color: 'Dourado', stock: 5 } },
    },
    include: { variants: true },
  });
  return product.variants[0]!;
}

const quote = (body: object) => request(app).post('/api/shipping/quote').send(body);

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

const sedex = {
  id: 2,
  name: 'SEDEX',
  price: '46.23',
  custom_price: '41.90',
  delivery_range: { min: 2, max: 3 },
  custom_delivery_range: { min: 2, max: 3 },
  company: { id: 1, name: 'Correios' },
};
const pac = {
  id: 1,
  name: 'PAC',
  price: '24.50',
  custom_price: '22.40',
  delivery_range: { min: 5, max: 8 },
  custom_delivery_range: { min: 5, max: 8 },
  company: { id: 1, name: 'Correios' },
};

const mockMelhorEnvio = (body: unknown, status = 200) =>
  vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => new Response(JSON.stringify(body), { status }));

describe('regras do frete', () => {
  it('peso da encomenda = peças + embalagem', () => {
    expect(
      packageWeightGrams([
        { weightGrams: 30, quantity: 2 },
        { weightGrams: 50, quantity: 1 },
      ]),
    ).toBe(30 * 2 + 50 + 100);
  });

  it('ordena por preço, soma o dia de preparo e dá frete grátis na mais barata', () => {
    const quotes = [
      {
        serviceId: 2,
        name: 'SEDEX',
        carrier: 'Correios',
        priceCents: 4190,
        days: { min: 2, max: 3 },
      },
      {
        serviceId: 1,
        name: 'PAC',
        carrier: 'Correios',
        priceCents: 2240,
        days: { min: 5, max: 8 },
      },
    ];

    const normal = toShippingOptions(quotes);
    expect(normal.map((o) => [o.id, o.priceCents, o.days, o.isFree])).toEqual([
      ['me-1', 2240, { min: 6, max: 9 }, false],
      ['me-2', 4190, { min: 3, max: 4 }, false],
    ]);

    // Frete grátis vale para todas as opções (a loja paga)
    expect(applyFreeShipping(normal, 19_899, DEFAULT_STORE_SETTINGS)).toEqual(normal);
    const free = applyFreeShipping(normal, 19_900, DEFAULT_STORE_SETTINGS);
    expect(free.map((o) => [o.id, o.priceCents, o.isFree])).toEqual([
      ['me-1', 0, true],
      ['me-2', 0, true],
    ]);
    // Frete grátis desligado no painel: ninguém ganha
    const off = { ...DEFAULT_STORE_SETTINGS, freeShippingEnabled: false };
    expect(applyFreeShipping(normal, 1_000_000, off)).toEqual(normal);
  });

  it('frete fixo quando o Melhor Envio não está configurado', () => {
    expect(fixedShippingOption(DEFAULT_STORE_SETTINGS)).toMatchObject({
      id: 'fixo',
      priceCents: 1500,
      isFree: false,
    });
    expect(
      fixedShippingOption({ ...DEFAULT_STORE_SETTINGS, flatShippingCents: 990 }),
    ).toMatchObject({ priceCents: 990 });
  });

  it('ignora serviços com erro, sem preço ou resposta estranha', () => {
    expect(parseCalculateResponse(null)).toEqual([]);
    expect(parseCalculateResponse({ message: 'erro' })).toEqual([]);
    expect(
      parseCalculateResponse([
        pac,
        { id: 2, name: 'SEDEX', error: 'Serviço indisponível para o trecho.' },
        { id: 3, name: 'Outro', price: 'abc' },
      ]),
    ).toEqual([
      {
        serviceId: 1,
        name: 'PAC',
        carrier: 'Correios',
        priceCents: 2240,
        days: { min: 5, max: 8 },
      },
    ]);
  });
});

describe('POST /api/shipping/quote', () => {
  it('sem Melhor Envio: devolve o frete fixo, sem chamar a internet', async () => {
    const variant = await createVariant();
    const fetchMock = vi.spyOn(globalThis, 'fetch');

    const res = await quote({ cep: '01310-100', items: [{ variantId: variant.id, quantity: 2 }] });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      cep: '01310100',
      freeShippingFromCents: 19_900,
      options: [
        {
          id: 'fixo',
          name: 'Frete padrão',
          carrier: null,
          priceCents: 1500,
          days: null,
          isFree: false,
          priceToBeAgreed: false,
        },
      ],
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('com Melhor Envio: envia a encomenda certa e devolve as opções', async () => {
    const variant = await createVariant();
    await withMelhorEnvio(async () => {
      const fetchMock = mockMelhorEnvio([sedex, pac]);

      const res = await quote({ cep: '20040020', items: [{ variantId: variant.id, quantity: 2 }] });

      expect(res.status).toBe(200);
      expect(res.body.options).toEqual([
        {
          id: 'me-1',
          name: 'PAC',
          carrier: 'Correios',
          priceCents: 2240,
          days: { min: 6, max: 9 },
          isFree: false,
          priceToBeAgreed: false,
        },
        {
          id: 'me-2',
          name: 'SEDEX',
          carrier: 'Correios',
          priceCents: 4190,
          days: { min: 3, max: 4 },
          isFree: false,
          priceToBeAgreed: false,
        },
      ]);

      const [url, init] = fetchMock.mock.calls[0]!;
      expect(String(url)).toBe('https://sandbox.melhorenvio.com.br/api/v2/me/shipment/calculate');
      const headers = init!.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer token-falso-do-melhor-envio-para-testes');
      expect(headers['User-Agent']).toBe('Mylla Acessorios (contato@exemplo.com)');
      expect(JSON.parse(init!.body as string)).toEqual({
        from: { postal_code: '01001000' },
        to: { postal_code: '20040020' },
        products: [
          // 2 anéis de 30 g + 100 g de embalagem = 0,16 kg; seguro = R$ 99,80
          {
            id: 'encomenda',
            width: 11,
            height: 4,
            length: 16,
            weight: 0.16,
            insurance_value: 99.8,
            quantity: 1,
          },
        ],
        options: { receipt: false, own_hand: false },
        services: '1,2',
      });
    });
  });

  it('a partir de R$ 199 todas as opções são grátis', async () => {
    const variant = await createVariant({ priceCents: 10_000 });
    await withMelhorEnvio(async () => {
      mockMelhorEnvio([sedex, pac]);
      const res = await quote({ cep: '20040020', items: [{ variantId: variant.id, quantity: 2 }] });
      expect(res.body.options.map((o: { priceCents: number }) => o.priceCents)).toEqual([0, 0]);
    });
  });

  it('repete a mesma cotação sem chamar o Melhor Envio de novo', async () => {
    const variant = await createVariant();
    await withMelhorEnvio(async () => {
      const fetchMock = mockMelhorEnvio([pac]);
      const body = { cep: '20040020', items: [{ variantId: variant.id, quantity: 1 }] };

      await quote(body);
      await quote(body);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      await quote({ ...body, cep: '30130010' }); // outro CEP: nova cotação
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });

  it('Melhor Envio fora do ar: 502 com mensagem amigável', async () => {
    const variant = await createVariant();
    await withMelhorEnvio(async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      mockMelhorEnvio({ message: 'Unauthenticated.' }, 401);

      const res = await quote({ cep: '20040020', items: [{ variantId: variant.id, quantity: 1 }] });

      expect(res.status).toBe(502);
      expect(res.body.error.message).toMatch(/calcular o frete/);
      expect(JSON.stringify(res.body)).not.toContain('token-falso');
    });
  });

  it('nenhum serviço atende o CEP: 400 no campo do CEP', async () => {
    const variant = await createVariant();
    await withMelhorEnvio(async () => {
      mockMelhorEnvio([{ id: 1, name: 'PAC', error: 'CEP de destino inválido' }]);
      const res = await quote({ cep: '99999999', items: [{ variantId: variant.id, quantity: 1 }] });
      expect(res.status).toBe(400);
      expect(res.body.error.fields.cep).toBeDefined();
    });
  });

  it('valida o CEP e a sacola', async () => {
    const variant = await createVariant();
    expect(
      (await quote({ cep: '123', items: [{ variantId: variant.id, quantity: 1 }] })).status,
    ).toBe(400);
    expect((await quote({ cep: '01310100', items: [] })).status).toBe(400);

    // Produto tirado de venda: não há o que entregar
    await prisma.product.updateMany({ data: { isActive: false } });
    const res = await quote({ cep: '01310100', items: [{ variantId: variant.id, quantity: 1 }] });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/não estão mais disponíveis/);
  });
});

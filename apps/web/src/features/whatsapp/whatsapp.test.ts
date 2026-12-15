import { describe, expect, it } from 'vitest';
import type { CartQuote, CartQuoteItem } from '@loja/shared';
import { generalMessage, productMessage, quoteMessage, whatsappUrl } from './whatsapp';

// formatMoney usa um espaço "inquebrável" depois do R$; aqui comparamos com espaço comum
const plain = (text: string) => text.replace(/\u00a0/g, ' ');

describe('whatsappUrl', () => {
  it('abre a conversa com o número do vendedor e o texto codificado', () => {
    expect(whatsappUrl('Olá! Tudo bem?')).toBe(
      'https://wa.me/5511948606100?text=Ol%C3%A1!%20Tudo%20bem%3F',
    );
  });
});

describe('generalMessage', () => {
  it('é só uma saudação', () => {
    expect(generalMessage()).toBe(
      'Olá! Vim pelo site da Mylla Acessórios e gostaria de tirar uma dúvida.',
    );
  });
});

describe('productMessage', () => {
  const base = {
    name: 'Anel Solitário',
    priceCents: 4990,
    url: 'https://mylla.com.br/produto/anel-solitario',
    inStock: true,
  };

  it('traz o produto, a variação escolhida, o preço e o link', () => {
    expect(plain(productMessage({ ...base, variantLabel: 'Dourado · 16' }))).toBe(
      [
        'Olá! Vim pelo site da Mylla Acessórios e tenho interesse neste produto:',
        '',
        '*Anel Solitário (Dourado · 16)*',
        'R$ 49,90',
        'https://mylla.com.br/produto/anel-solitario',
      ].join('\n'),
    );
  });

  it('funciona sem variação escolhida', () => {
    expect(productMessage({ ...base, variantLabel: null })).toContain('*Anel Solitário*');
  });

  it('produto esgotado: pergunta se vai voltar', () => {
    const text = productMessage({ ...base, variantLabel: null, inStock: false });
    expect(text).toContain('está esgotado no site; ele vai voltar?');
  });
});

describe('quoteMessage', () => {
  const item = (over: Partial<CartQuoteItem>): CartQuoteItem => ({
    variantId: 'v1',
    status: 'ok',
    quantity: 1,
    requestedQuantity: 1,
    maxQuantity: 5,
    productName: 'Anel Solitário',
    productSlug: 'anel-solitario',
    variantLabel: null,
    image: null,
    unitPriceCents: 4990,
    originalPriceCents: 4990,
    totalCents: 4990,
    ...over,
  });

  const cart = (items: CartQuoteItem[], subtotal: number): CartQuote => ({
    items,
    itemCount: items.reduce((sum, i) => sum + i.quantity, 0),
    subtotalCents: subtotal,
    freeShippingFromCents: 19900,
    hasIssues: items.some((i) => i.status !== 'ok'),
  });

  it('lista os itens com quantidade e valor, e fecha com frete e total', () => {
    const text = quoteMessage(
      cart(
        [
          item({ variantLabel: 'Dourado · 16', quantity: 2, totalCents: 9980 }),
          item({ variantId: 'v2', productName: 'Brinco Gota', totalCents: 5490 }),
        ],
        15470,
      ),
      {
        cep: '09571010',
        option: {
          id: 'me-1',
          name: 'PAC',
          carrier: 'Correios',
          priceCents: 2240,
          days: { min: 6, max: 9 },
          isFree: false,
          priceToBeAgreed: false,
        },
      },
    );
    expect(plain(text)).toBe(
      [
        'Olá! Vim pelo site da Mylla Acessórios e gostaria de um orçamento:',
        '',
        '• 2x Anel Solitário (Dourado · 16) — R$ 99,80',
        '• 1x Brinco Gota — R$ 54,90',
        '',
        'Subtotal: R$ 154,70',
        'Frete (Correios PAC, CEP 09571-010): R$ 22,40',
        '*Total: R$ 177,10*',
      ].join('\n'),
    );
  });

  it('frete grátis aparece escrito; itens indisponíveis ficam de fora', () => {
    const text = quoteMessage(
      cart(
        [
          item({ quantity: 4, totalCents: 19960 }),
          item({ variantId: 'v2', productName: 'Esgotado', status: 'unavailable', totalCents: 0 }),
        ],
        19960,
      ),
      {
        cep: '09571010',
        option: {
          id: 'me-1',
          name: 'PAC',
          carrier: 'Correios',
          priceCents: 0,
          priceToBeAgreed: false,
          days: null,
          isFree: true,
        },
      },
    );
    expect(text).toContain('Frete (Correios PAC, CEP 09571-010): Grátis');
    expect(text).not.toContain('Esgotado');
  });

  it('motoboy: frete a combinar e total sem frete', () => {
    const text = quoteMessage(cart([item({})], 4990), {
      cep: '09571010',
      option: {
        id: 'motoboy',
        name: 'Motoboy / Uber',
        carrier: null,
        priceCents: 0,
        priceToBeAgreed: true,
        days: null,
        isFree: false,
      },
    });
    expect(plain(text)).toContain(
      'Frete (Motoboy / Uber, CEP 09571-010): A combinar\n*Total sem frete: R$ 49,90*',
    );
  });

  it('sem o frete calculado, avisa que falta calcular', () => {
    const text = quoteMessage(cart([item({})], 4990));
    expect(plain(text)).toContain('Frete: a calcular\n*Total sem frete: R$ 49,90*');
  });
});

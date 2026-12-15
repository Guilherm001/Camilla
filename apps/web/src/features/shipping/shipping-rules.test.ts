import { describe, expect, it } from 'vitest';
import type { ShippingOption } from '@loja/shared';
import {
  cleanCep,
  formatDays,
  isFreeShipping,
  pickShippingOption,
  shippingName,
  shippingPrice,
} from './shipping-rules';

const pac: ShippingOption = {
  id: 'me-1',
  name: 'PAC',
  carrier: 'Correios',
  priceCents: 2240,
  days: { min: 6, max: 9 },
  isFree: false,
  priceToBeAgreed: false,
};
const sedex: ShippingOption = { ...pac, id: 'me-2', name: 'SEDEX', priceCents: 4190 };

describe('frete na tela', () => {
  it('escreve o prazo', () => {
    expect(formatDays({ min: 6, max: 9 })).toBe('6 a 9 dias úteis');
    expect(formatDays({ min: 3, max: 3 })).toBe('3 dias úteis');
    expect(formatDays({ min: 1, max: 1 })).toBe('1 dia útil');
    expect(formatDays(null)).toBeNull();
  });

  it('escreve o nome e o preço', () => {
    expect(shippingName(pac)).toBe('Correios PAC');
    expect(shippingName({ name: 'Frete padrão', carrier: null })).toBe('Frete padrão');
    expect(shippingPrice(pac)).toMatch(/R\$\s22,40/);
    expect(shippingPrice({ priceCents: 0, priceToBeAgreed: false })).toBe('Grátis');
    expect(shippingPrice({ priceCents: 0, priceToBeAgreed: true })).toBe('A combinar');
  });

  it('motoboy "a combinar" não conta como grátis', () => {
    expect(isFreeShipping({ priceCents: 0, priceToBeAgreed: false })).toBe(true);
    expect(isFreeShipping({ priceCents: 0, priceToBeAgreed: true })).toBe(false);
    expect(isFreeShipping(pac)).toBe(false);
  });

  it('escolhe a opção marcada ou a mais barata', () => {
    expect(pickShippingOption([pac, sedex], 'me-2')).toBe(sedex);
    expect(pickShippingOption([pac, sedex], null)).toBe(pac);
    expect(pickShippingOption([pac], 'me-2')).toBe(pac); // SEDEX sumiu para este CEP
    expect(pickShippingOption(undefined, 'me-1')).toBeUndefined();
  });

  it('limpa o CEP', () => {
    expect(cleanCep('09571-010')).toBe('09571010');
    expect(cleanCep('0957')).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { DEFAULT_STORE_SETTINGS } from '@loja/shared';
import { addCity, toFormValues, toSettingsInput } from './settings-form';

describe('formulário de configurações', () => {
  it('ida e volta: centavos -> texto -> centavos', () => {
    const values = toFormValues(DEFAULT_STORE_SETTINGS);
    expect(values.freeShippingFrom).toBe('199,00');
    expect(values.flatShipping).toBe('15,00');
    expect(toSettingsInput(values)).toEqual({ input: DEFAULT_STORE_SETTINGS });
  });

  it('aceita frete fixo zero e recusa valores inválidos', () => {
    const base = toFormValues(DEFAULT_STORE_SETTINGS);
    expect(toSettingsInput({ ...base, flatShipping: '0,00' })).toMatchObject({
      input: { flatShippingCents: 0 },
    });
    expect(toSettingsInput({ ...base, freeShippingFrom: '' })).toMatchObject({
      errors: { freeShippingFrom: expect.any(String) },
    });
    expect(toSettingsInput({ ...base, flatShipping: 'abc' })).toMatchObject({
      errors: { flatShipping: expect.any(String) },
    });
  });

  it('motoboy ligado precisa de pelo menos uma cidade', () => {
    const base = toFormValues(DEFAULT_STORE_SETTINGS);
    expect(toSettingsInput({ ...base, localDeliveryEnabled: true })).toMatchObject({
      errors: { localDeliveryCities: expect.any(String) },
    });
  });

  it('adiciona cidades sem repetir', () => {
    const first = addCity([], '  Santo   André ', 'SP');
    expect(first).toEqual({ cities: [{ city: 'Santo André', state: 'SP' }] });
    const cities = 'cities' in first ? first.cities : [];
    expect(addCity(cities, 'SANTO ANDRE', 'SP')).toEqual({ error: 'Essa cidade já está na lista' });
    expect(addCity(cities, 'Santo André', 'MG')).toMatchObject({ cities: { length: 2 } });
    expect(addCity(cities, '', 'SP')).toEqual({ error: 'Digite o nome da cidade' });
    expect(addCity(cities, 'Mauá', '')).toEqual({ error: 'Escolha o estado' });
  });
});

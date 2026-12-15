import { z } from 'zod';
import { BRAZIL_STATES } from './address.js';

// ---------------------------------------------------------------------------
// Configurações da loja (painel do admin)
// ---------------------------------------------------------------------------

/** Quantas cidades cabem na lista do motoboy. */
export const MAX_LOCAL_DELIVERY_CITIES = 50;
const MAX_MONEY_CENTS = 100_000_00; // R$ 100.000,00

/** "São Bernardo do Campo" -> "sao bernardo do campo" (para comparar nomes de cidade). */
export function normalizeCity(city: string) {
  return city.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export const localDeliveryCitySchema = z.object({
  city: z
    .string({ error: 'Informe a cidade' })
    .trim()
    .min(2, 'Informe a cidade')
    .max(60, 'Máximo de 60 caracteres'),
  state: z.enum(BRAZIL_STATES, { error: 'Escolha o estado' }),
});

export const storeSettingsSchema = z.object({
  freeShippingEnabled: z.boolean(),
  freeShippingFromCents: z
    .number({ error: 'Informe o valor' })
    .int()
    .min(1, 'Informe um valor maior que zero')
    .max(MAX_MONEY_CENTS, 'Valor muito alto'),
  flatShippingCents: z
    .number({ error: 'Informe o valor' })
    .int()
    .min(0, 'O valor não pode ser negativo')
    .max(MAX_MONEY_CENTS, 'Valor muito alto'),
  localDeliveryEnabled: z.boolean(),
  localDeliveryCities: z
    .array(localDeliveryCitySchema)
    .max(MAX_LOCAL_DELIVERY_CITIES, `No máximo ${MAX_LOCAL_DELIVERY_CITIES} cidades`)
    .refine(
      (cities) =>
        new Set(cities.map((c) => `${normalizeCity(c.city)}|${c.state}`)).size === cities.length,
      'A mesma cidade aparece duas vezes',
    ),
});

export type StoreSettingsInput = z.input<typeof storeSettingsSchema>;
export type StoreSettings = z.output<typeof storeSettingsSchema>;
export type LocalDeliveryCity = z.output<typeof localDeliveryCitySchema>;

/** Valores usados enquanto o admin não salvou nenhuma configuração. */
export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  freeShippingEnabled: true,
  freeShippingFromCents: 19_900,
  flatShippingCents: 1500,
  localDeliveryEnabled: false,
  localDeliveryCities: [],
};

/** A partir de quanto o frete é grátis, ou null se o frete grátis está desligado. */
export const freeShippingFrom = (settings: StoreSettings) =>
  settings.freeShippingEnabled ? settings.freeShippingFromCents : null;

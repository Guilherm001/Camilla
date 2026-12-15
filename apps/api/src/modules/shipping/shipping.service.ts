import {
  freeShippingFrom,
  type ShippingOption,
  type ShippingQuote,
  type ShippingQuoteData,
  type StoreSettings,
} from '@loja/shared';
import { env } from '../../config/env.js';
import { badRequest } from '../../lib/errors.js';
import { priceCart } from '../cart/cart.service.js';
import { getStoreSettings } from '../settings/settings.service.js';
import { calculate, type PackageInput } from './melhor-envio.js';
import { lookupCep, type CepLocation } from './viacep.js';
import {
  PACKAGE_BOX,
  applyFreeShipping,
  deliversLocally,
  fixedShippingOption,
  localDeliveryOption,
  packageWeightGrams,
  toShippingOptions,
  type CarrierQuote,
} from './shipping.rules.js';

const NO_ITEMS = 'Os itens da sacola não estão mais disponíveis.';
export const NO_DELIVERY = 'Não encontramos opções de entrega para este CEP. Confira o CEP.';

// Guarda as cotações por 10 minutos: a mesma sacola no mesmo CEP (sacola -> checkout
// -> confirmar) não pergunta de novo ao Melhor Envio, e o preço não muda no meio.
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 500;
const cache = new Map<string, { at: number; quotes: CarrierQuote[] }>();

/** Esvazia a memória das cotações (usado nos testes). */
export function clearShippingCache() {
  cache.clear();
}

async function cachedCalculate(input: PackageInput) {
  const key = [input.toCep, input.weightGrams, input.insuranceCents].join('|');
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.quotes;

  const quotes = await calculate(input);
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!); // sai a mais antiga
  cache.set(key, { at: Date.now(), quotes });
  return quotes;
}

/** O Melhor Envio está configurado? Sem ele, vale o frete fixo. */
export const realShippingEnabled = () => Boolean(env.MELHOR_ENVIO_TOKEN && env.STORE_CEP);

type PricedCart = Awaited<ReturnType<typeof priceCart>>;

/** As opções de entrega antes do frete grátis: Correios (Melhor Envio) ou o frete fixo. */
async function deliveryOptions(
  cep: string,
  cart: PricedCart,
  settings: StoreSettings,
): Promise<ShippingOption[]> {
  if (!realShippingEnabled()) return [fixedShippingOption(settings)];

  const quotes = await cachedCalculate({
    fromCep: env.STORE_CEP!,
    toCep: cep,
    ...PACKAGE_BOX,
    weightGrams: packageWeightGrams(cart.lines),
    insuranceCents: cart.subtotalCents,
  });
  return toShippingOptions(quotes);
}

/**
 * POST /api/shipping/quote — opções de entrega para a sacola neste CEP.
 * O peso e o valor são calculados aqui, com os dados do banco; o frete grátis, o
 * frete fixo e o motoboy seguem as configurações da loja.
 *
 * `location`: a cidade, quando já é conhecida (o endereço do checkout). Sem ela,
 * a cidade do CEP é consultada no ViaCEP, só se o motoboy estiver ligado.
 */
export async function quoteShipping(
  { cep, items }: ShippingQuoteData,
  location?: CepLocation,
): Promise<ShippingQuote> {
  const cart = await priceCart(items);
  if (cart.itemCount === 0) throw badRequest(NO_ITEMS);

  const settings = await getStoreSettings();
  const options = await deliveryOptions(cep, cart, settings);

  // Motoboy/Uber: só nas cidades marcadas no painel, sempre por último na lista
  if (settings.localDeliveryEnabled && settings.localDeliveryCities.length > 0) {
    if (deliversLocally(settings, location ?? (await lookupCep(cep)))) {
      options.push(localDeliveryOption());
    }
  }
  if (options.length === 0) throw badRequest(NO_DELIVERY, { cep: [NO_DELIVERY] });

  return {
    cep,
    freeShippingFromCents: freeShippingFrom(settings),
    options: applyFreeShipping(options, cart.subtotalCents, settings),
  };
}

import type { ShippingOption } from '@loja/shared';
import { formatMoney } from '../../lib/money';

// Regras do frete separadas da tela, para poderem ser testadas sozinhas.

/** { min: 6, max: 9 } -> "6 a 9 dias úteis"; { min: 3, max: 3 } -> "3 dias úteis". */
export function formatDays(days: ShippingOption['days']) {
  if (!days) return null;
  const unit = days.max === 1 ? 'dia útil' : 'dias úteis';
  return days.min === days.max ? `${days.max} ${unit}` : `${days.min} a ${days.max} ${unit}`;
}

/** "Correios PAC" ou só "Frete padrão" (quando não há transportadora). */
export function shippingName(option: Pick<ShippingOption, 'name' | 'carrier'>) {
  return option.carrier ? `${option.carrier} ${option.name}` : option.name;
}

/** Sai de graça de verdade (o motoboy "a combinar" também vem com 0, mas não é grátis). */
export function isFreeShipping(option: Pick<ShippingOption, 'priceCents' | 'priceToBeAgreed'>) {
  return option.priceCents === 0 && !option.priceToBeAgreed;
}

/** "A combinar" (motoboy), "Grátis" ou "R$ 22,40". */
export function shippingPrice(option: Pick<ShippingOption, 'priceCents' | 'priceToBeAgreed'>) {
  if (option.priceToBeAgreed) return 'A combinar';
  return option.priceCents === 0 ? 'Grátis' : formatMoney(option.priceCents);
}

/**
 * A opção escolhida: a que a pessoa marcou; se ela não marcou (ou a opção não
 * existe mais para este CEP), a mais barata, que vem primeiro.
 */
export function pickShippingOption(options: ShippingOption[] | undefined, chosenId: string | null) {
  if (!options) return undefined;
  return options.find((o) => o.id === chosenId) ?? options[0];
}

/** Só os números do CEP, ou null se não tiver 8 dígitos. */
export function cleanCep(value: string) {
  const digits = value.replace(/\D/g, '');
  return digits.length === 8 ? digits : null;
}

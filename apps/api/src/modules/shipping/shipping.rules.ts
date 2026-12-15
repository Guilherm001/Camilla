import { freeShippingFrom, type ShippingOption, type StoreSettings } from '@loja/shared';

// Regras de frete da loja (só cálculo, sem banco nem internet: fácil de testar).

/**
 * A caixa padrão das encomendas, em centímetros. Bijuterias cabem numa caixinha
 * pequena; 16 x 11 cm é o mínimo que os Correios aceitam para caixa.
 */
export const PACKAGE_BOX = { lengthCm: 16, widthCm: 11, heightCm: 4 };
/** Peso da caixa e da proteção, somado ao peso das peças. */
export const PACKAGING_GRAMS = 100;
/** Dias úteis para separar e postar o pedido, somados ao prazo da transportadora. */
export const HANDLING_DAYS = 1;

/** Peso total da encomenda em gramas: as peças e a embalagem. */
export function packageWeightGrams(lines: { weightGrams: number; quantity: number }[]) {
  return lines.reduce((sum, l) => sum + l.weightGrams * l.quantity, PACKAGING_GRAMS);
}

/** Uma cotação da transportadora, antes das regras da loja. */
export type CarrierQuote = {
  serviceId: number;
  name: string;
  carrier: string;
  priceCents: number;
  days: { min: number; max: number } | null;
};

/**
 * Transforma as cotações da transportadora nas opções que a cliente vê:
 * soma o tempo de preparo e ordena da mais barata para a mais cara.
 */
export function toShippingOptions(quotes: CarrierQuote[]): ShippingOption[] {
  return quotes
    .map<ShippingOption>((q) => ({
      id: `me-${q.serviceId}`,
      name: q.name,
      carrier: q.carrier,
      priceCents: q.priceCents,
      days: q.days && { min: q.days.min + HANDLING_DAYS, max: q.days.max + HANDLING_DAYS },
      isFree: false,
    }))
    .sort((a, b) => a.priceCents - b.priceCents || a.id.localeCompare(b.id));
}

/** A compra chegou ao valor do frete grátis (configurado pelo admin)? */
export function qualifiesForFreeShipping(subtotalCents: number, settings: StoreSettings) {
  const from = freeShippingFrom(settings);
  return from !== null && subtotalCents >= from;
}

/** Frete grátis vale para TODAS as opções (Correios e motoboy): a loja paga. */
export function applyFreeShipping(
  options: ShippingOption[],
  subtotalCents: number,
  settings: StoreSettings,
): ShippingOption[] {
  if (!qualifiesForFreeShipping(subtotalCents, settings)) return options;
  return options.map((option) => ({ ...option, priceCents: 0, isFree: true }));
}

/** Sem o Melhor Envio configurado: o frete fixo (valor definido pelo admin). */
export function fixedShippingOption(settings: StoreSettings): ShippingOption {
  return {
    id: 'fixo',
    name: 'Frete padrão',
    carrier: null,
    priceCents: settings.flatShippingCents,
    days: null,
    isFree: settings.flatShippingCents === 0,
  };
}

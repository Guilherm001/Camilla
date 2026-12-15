import { useSyncExternalStore } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ShippingQuote } from '@loja/shared';
import { api } from '../../api/client';
import type { CartItem } from '../cart/cart-rules';

// O CEP digitado na sacola e a opção de frete escolhida ficam só na memória da
// aba (não são salvos no navegador): servem para levar a escolha da sacola para
// o checkout sem guardar dados pessoais.

type ShippingChoice = { cep: string | null; optionId: string | null };

let choice: ShippingChoice = { cep: null, optionId: null };
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const shippingChoice = {
  setCep(cep: string | null) {
    choice = { cep, optionId: null };
    listeners.forEach((l) => l());
  },
  setOption(optionId: string) {
    choice = { ...choice, optionId };
    listeners.forEach((l) => l());
  },
  /** Escolha feita no checkout: o CEP é o do endereço de entrega */
  choose(cep: string, optionId: string) {
    choice = { cep, optionId };
    listeners.forEach((l) => l());
  },
};

/** O CEP e a opção de frete escolhidos (re-renderiza quando mudam). */
export function useShippingChoice() {
  return useSyncExternalStore(subscribe, () => choice);
}

export const shippingKeys = { all: ['shipping'] as const };

/**
 * Opções de entrega (preço e prazo) para a sacola neste CEP.
 * Só consulta quando há CEP; refaz quando o CEP ou os itens mudam.
 */
export function useShippingQuote(cep: string | null, items: CartItem[]) {
  return useQuery({
    queryKey: [...shippingKeys.all, cep, items],
    queryFn: () => api<ShippingQuote>('/shipping/quote', { method: 'POST', body: { cep, items } }),
    enabled: Boolean(cep) && items.length > 0,
    placeholderData: keepPreviousData, // ao mudar a quantidade, as opções não somem
    staleTime: 5 * 60 * 1000, // a API guarda a cotação por 10 minutos
    retry: false, // CEP inválido não melhora tentando de novo
  });
}

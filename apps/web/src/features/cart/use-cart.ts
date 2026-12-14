import { useSyncExternalStore } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { CartQuote, CartQuoteItem } from '@loja/shared';
import { api } from '../../api/client';
import {
  addItem,
  countUnits,
  parseStoredCart,
  removeItem,
  setQuantity,
  type CartItem,
} from './cart-rules';

// A sacola mora no localStorage do navegador (sobrevive a fechar a aba e não
// precisa de login). Este arquivo é o "armazém": guarda, avisa os componentes
// quando muda e mantém abas diferentes sincronizadas.

const STORAGE_KEY = 'mylla:sacola';
const listeners = new Set<() => void>();
let items: CartItem[] = load();
/**
 * Itens cuja quantidade a loja precisou diminuir (variação -> quanto havia).
 * Fica só na memória, para a tela continuar mostrando o aviso depois do ajuste.
 */
let adjusted: Readonly<Record<string, number>> = {};

function notify() {
  listeners.forEach((listener) => listener());
}

/** Mexer num item (mudar quantidade, remover) apaga o aviso dele. */
function forget(variantId: string) {
  if (!(variantId in adjusted)) return;
  const { [variantId]: _removed, ...rest } = adjusted;
  adjusted = rest;
}

function load() {
  try {
    return parseStoredCart(localStorage.getItem(STORAGE_KEY));
  } catch {
    return []; // navegação privada pode bloquear o localStorage
  }
}

function save(next: CartItem[]) {
  items = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // sem localStorage a sacola ainda funciona enquanto a aba estiver aberta
  }
  notify();
}

// Outra aba mudou a sacola: atualiza esta também
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) return;
    items = load();
    notify();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Ações da sacola (podem ser usadas fora de componentes). */
export const cartActions = {
  add(variantId: string, quantity = 1) {
    const result = addItem(items, variantId, quantity);
    if (result.ok) save(result.items);
    return result;
  },
  setQuantity(variantId: string, quantity: number) {
    forget(variantId);
    save(setQuantity(items, variantId, quantity));
  },
  remove(variantId: string) {
    forget(variantId);
    save(removeItem(items, variantId));
  },
  clear() {
    adjusted = {};
    save([]);
  },
};

/**
 * A API avisou que alguns itens têm menos estoque do que o pedido: a sacola
 * guardada passa a ter a quantidade possível (assim o contador do cabeçalho bate
 * com o resumo) e o aviso fica registrado para a tela.
 */
function applyAdjustments(lines: CartQuoteItem[]) {
  const reduced = lines.filter((line) => line.status === 'reduced');
  if (reduced.length === 0) return;
  adjusted = {
    ...adjusted,
    ...Object.fromEntries(reduced.map((l) => [l.variantId, l.maxQuantity])),
  };
  save(reduced.reduce((acc, line) => setQuantity(acc, line.variantId, line.quantity), items));
}

/** Itens que tiveram a quantidade diminuída pela loja (variação -> quanto havia). */
export function useAdjustedItems() {
  return useSyncExternalStore(subscribe, () => adjusted);
}

/** Itens da sacola (variação + quantidade). O componente re-renderiza quando mudam. */
export function useCartItems() {
  return useSyncExternalStore(subscribe, () => items);
}

/** Total de unidades, para o contador do cabeçalho. */
export function useCartCount() {
  return countUnits(useCartItems());
}

/**
 * A sacola conferida pela API: preços atuais, estoque, frete e total.
 * Refaz a consulta sempre que os itens mudam.
 */
export function useCartQuote() {
  const cartItems = useCartItems();
  return useQuery({
    queryKey: ['cart', 'quote', cartItems],
    queryFn: async () => {
      const { cart } = await api<{ cart: CartQuote }>('/cart/quote', {
        method: 'POST',
        body: { items: cartItems },
      });
      applyAdjustments(cart.items);
      return cart;
    },
    placeholderData: keepPreviousData, // ao mudar a quantidade, a tela não "pisca"
  });
}

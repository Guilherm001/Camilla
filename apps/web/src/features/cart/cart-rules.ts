import { z } from 'zod';
import { MAX_CART_ITEMS, MAX_QUANTITY_PER_ITEM } from '@loja/shared';

// Regras da sacola guardada no navegador, em funções "puras" (recebem a sacola e
// devolvem uma nova, sem mexer em nada fora delas). Assim dá para testar sem navegador.

export type CartItem = { variantId: string; quantity: number };

export type AddResult =
  { ok: true; items: CartItem[] } | { ok: false; reason: 'max-quantity' | 'cart-full' };

/** Adiciona uma unidade (ou mais). Se a variação já está na sacola, soma. */
export function addItem(items: CartItem[], variantId: string, quantity = 1): AddResult {
  const existing = items.find((item) => item.variantId === variantId);
  if (existing) {
    if (existing.quantity >= MAX_QUANTITY_PER_ITEM) return { ok: false, reason: 'max-quantity' };
    const next = Math.min(existing.quantity + quantity, MAX_QUANTITY_PER_ITEM);
    return { ok: true, items: setQuantity(items, variantId, next) };
  }
  if (items.length >= MAX_CART_ITEMS) return { ok: false, reason: 'cart-full' };
  return {
    ok: true,
    items: [...items, { variantId, quantity: Math.min(quantity, MAX_QUANTITY_PER_ITEM) }],
  };
}

/** Muda a quantidade (entre 1 e o limite). Para tirar da sacola, use removeItem. */
export function setQuantity(items: CartItem[], variantId: string, quantity: number) {
  const safe = Math.max(1, Math.min(Math.trunc(quantity), MAX_QUANTITY_PER_ITEM));
  return items.map((item) => (item.variantId === variantId ? { ...item, quantity: safe } : item));
}

export function removeItem(items: CartItem[], variantId: string) {
  return items.filter((item) => item.variantId !== variantId);
}

export function countUnits(items: CartItem[]) {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

// O localStorage pode ter sido editado à mão (ou ser de uma versão antiga do site):
// lemos com cuidado e descartamos o que não fizer sentido, em vez de quebrar a página.
const storedItemSchema = z.object({
  variantId: z.uuid(),
  quantity: z.number().int().min(1).max(MAX_QUANTITY_PER_ITEM),
});

export function parseStoredCart(raw: string | null): CartItem[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const items: CartItem[] = [];
    for (const entry of data) {
      const parsed = storedItemSchema.safeParse(entry);
      const duplicate = parsed.success && items.some((i) => i.variantId === parsed.data.variantId);
      if (parsed.success && !duplicate) items.push(parsed.data);
    }
    return items.slice(0, MAX_CART_ITEMS);
  } catch {
    return [];
  }
}

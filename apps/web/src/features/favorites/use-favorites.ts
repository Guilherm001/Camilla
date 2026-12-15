import { useSyncExternalStore } from 'react';
import { parseStoredFavorites, toggleFavorite } from './favorites-rules';

// Os favoritos moram no localStorage, como a sacola: não precisa de login e
// nada pessoal vai para o servidor. Abas diferentes ficam sincronizadas.

const STORAGE_KEY = 'mylla:favoritos';
const listeners = new Set<() => void>();
let ids: string[] = load();

function load() {
  try {
    return parseStoredFavorites(localStorage.getItem(STORAGE_KEY));
  } catch {
    return []; // navegação privada pode bloquear o localStorage
  }
}

function save(next: string[]) {
  ids = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // sem localStorage os favoritos funcionam enquanto a aba estiver aberta
  }
  listeners.forEach((listener) => listener());
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) return;
    ids = load();
    listeners.forEach((listener) => listener());
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const favoriteActions = {
  toggle(id: string) {
    save(toggleFavorite(ids, id));
  },
  /** Tira da lista os produtos que a loja não vende mais. */
  keepOnly(validIds: string[]) {
    const valid = new Set(validIds);
    const next = ids.filter((id) => valid.has(id));
    if (next.length !== ids.length) save(next);
  },
};

/** Lista de ids favoritos (o mais recente primeiro). */
export function useFavoriteIds() {
  return useSyncExternalStore(subscribe, () => ids);
}

export function useIsFavorite(id: string) {
  return useSyncExternalStore(subscribe, () => ids.includes(id));
}

import { MAX_FAVORITES } from '@loja/shared';

// Regras da lista de favoritos (sem React, fáceis de testar).
// A lista é só de ids de produto, do mais recente para o mais antigo.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** O localStorage pode ter lixo (editado à mão, versão antiga): só passa id válido. */
export function parseStoredFavorites(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const ids = value.filter((id): id is string => typeof id === 'string' && UUID.test(id));
    return [...new Set(ids)].slice(0, MAX_FAVORITES);
  } catch {
    return [];
  }
}

/** Marca ou desmarca. O novo vai para o começo; passou do limite, sai o mais antigo. */
export function toggleFavorite(ids: string[], id: string): string[] {
  if (ids.includes(id)) return ids.filter((v) => v !== id);
  return [id, ...ids].slice(0, MAX_FAVORITES);
}

import { describe, expect, it } from 'vitest';
import { MAX_FAVORITES } from '@loja/shared';
import { parseStoredFavorites, toggleFavorite } from './favorites-rules';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('favoritos', () => {
  it('lê só ids válidos, sem repetir', () => {
    expect(parseStoredFavorites(null)).toEqual([]);
    expect(parseStoredFavorites('não é json')).toEqual([]);
    expect(parseStoredFavorites('{"a":1}')).toEqual([]);
    expect(parseStoredFavorites(JSON.stringify([id(1), 'abc', 3, id(1), id(2)]))).toEqual([
      id(1),
      id(2),
    ]);
  });

  it('marca no começo e desmarca', () => {
    let ids = toggleFavorite([], id(1));
    ids = toggleFavorite(ids, id(2));
    expect(ids).toEqual([id(2), id(1)]);
    expect(toggleFavorite(ids, id(2))).toEqual([id(1)]);
  });

  it('passou do limite, sai o mais antigo', () => {
    const full = Array.from({ length: MAX_FAVORITES }, (_, i) => id(i + 1));
    const next = toggleFavorite(full, id(999));
    expect(next).toHaveLength(MAX_FAVORITES);
    expect(next[0]).toBe(id(999));
    expect(next).not.toContain(id(MAX_FAVORITES));
  });
});

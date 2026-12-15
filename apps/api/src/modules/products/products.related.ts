// "Combina com": peças de OUTRAS categorias que completam o produto
// (colar -> brinco, pulseira...). Escolhidas sozinhas, sem trabalho para a loja.

/** Quantas sugestões a página do produto mostra. */
export const MATCHES_LIMIT = 4;
/** No máximo 2 da mesma categoria, para variar (não 4 brincos). */
const MAX_PER_CATEGORY = 2;

export type MatchInfo = {
  id: string;
  categoryId: string;
  /** Coleções LIGADAS em que o produto está */
  collectionIds: string[];
  /** Cores das variações à venda ("Dourado", "Prata"...) */
  colors: (string | null)[];
  createdAt: Date;
};

/** "Dourado ", "dourado" e "Dôurado" contam como a mesma cor. */
export const normalizeColor = (color: string) =>
  color.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

const colorSet = (colors: (string | null)[]) =>
  new Set(colors.filter((c): c is string => Boolean(c?.trim())).map(normalizeColor));

/**
 * Pontos de cada candidata:
 * - mesma coleção (campanha): +2
 * - mesma cor: +2
 * Empate: a mais nova primeiro. Só entram peças de outra categoria.
 */
export function pickMatches<T extends MatchInfo>(
  product: MatchInfo,
  candidates: T[],
  limit = MATCHES_LIMIT,
): T[] {
  const collections = new Set(product.collectionIds);
  const colors = colorSet(product.colors);

  const scored = candidates
    .filter((c) => c.id !== product.id && c.categoryId !== product.categoryId)
    .map((c) => {
      const sameCollection = c.collectionIds.some((id) => collections.has(id));
      const sameColor = [...colorSet(c.colors)].some((color) => colors.has(color));
      return { item: c, score: (sameCollection ? 2 : 0) + (sameColor ? 2 : 0) };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.item.createdAt.getTime() - a.item.createdAt.getTime() ||
        a.item.id.localeCompare(b.item.id),
    );

  const picked: T[] = [];
  const perCategory = new Map<string, number>();
  for (const { item } of scored) {
    const count = perCategory.get(item.categoryId) ?? 0;
    if (count >= MAX_PER_CATEGORY) continue;
    perCategory.set(item.categoryId, count + 1);
    picked.push(item);
    if (picked.length === limit) return picked;
  }
  // Poucas categorias na loja: completa com o que sobrou, mantendo a ordem
  for (const { item } of scored) {
    if (picked.length === limit) break;
    if (!picked.includes(item)) picked.push(item);
  }
  return picked;
}

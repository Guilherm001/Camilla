/**
 * Transforma um nome em "slug", o pedaço legível da URL:
 * "Anel Solitário Prata" -> "anel-solitario-prata"
 */
export function slugify(text: string) {
  const slug = text
    .normalize('NFD') // separa as letras dos acentos ("á" -> "a" + "´")
    .replace(/[̀-ͯ]/g, '') // remove os acentos
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-') // qualquer coisa que não seja letra/número vira "-"
    .replace(/^-+|-+$/g, '') // tira "-" do começo e do fim
    .slice(0, 80)
    .replace(/-+$/g, '');
  return slug || 'item';
}

/**
 * Garante um slug que ainda não existe, acrescentando -2, -3... se preciso.
 * `isTaken` diz se um slug já está em uso.
 */
export async function uniqueSlug(base: string, isTaken: (slug: string) => Promise<boolean>) {
  let candidate = base;
  for (let n = 2; await isTaken(candidate); n++) {
    candidate = `${base}-${n}`;
  }
  return candidate;
}

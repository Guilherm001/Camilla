import type { PublicVariant } from '@loja/shared';

// Lógica da escolha de variação na página do produto, separada da tela para poder ser testada.
//
// Exemplo: um anel com as variações
//   Dourado/16 (tem), Dourado/18 (esgotado), Prateado/16 (tem)
// vira dois grupos de botões: Cor [Dourado, Prateado] e Tamanho [16, 18].
// Com "Dourado" escolhido, o botão "18" aparece como esgotado.

export type Dimension = 'color' | 'size' | 'model';
export type Selection = Partial<Record<Dimension, string>>;
export type OptionGroup = { key: Dimension; label: string; values: string[] };

const DIMENSIONS: { key: Dimension; label: string }[] = [
  { key: 'color', label: 'Cor' },
  { key: 'model', label: 'Modelo' },
  { key: 'size', label: 'Tamanho' },
];

/** Grupos de opções que o produto tem (só os atributos usados em alguma variação). */
export function getOptionGroups(variants: PublicVariant[]): OptionGroup[] {
  return DIMENSIONS.map(({ key, label }) => ({
    key,
    label,
    // Set mantém a ordem em que os valores aparecem e remove repetidos
    values: [...new Set(variants.map((v) => v[key]).filter((v): v is string => v !== null))],
  })).filter((group) => group.values.length > 0);
}

/** A variação combina com tudo o que foi escolhido (ignorando o grupo `except`)? */
function matches(variant: PublicVariant, selection: Selection, except?: Dimension) {
  return (Object.entries(selection) as [Dimension, string][]).every(
    ([key, value]) => key === except || variant[key] === value,
  );
}

/** Seleção inicial: grupos com uma opção só já vêm escolhidos. */
export function initialSelection(groups: OptionGroup[]): Selection {
  const selection: Selection = {};
  for (const group of groups) if (group.values.length === 1) selection[group.key] = group.values[0];
  return selection;
}

/** Existe essa opção com estoque, considerando o que já foi escolhido nos outros grupos? */
export function isOptionInStock(
  variants: PublicVariant[],
  selection: Selection,
  key: Dimension,
  value: string,
) {
  return variants.some((v) => v[key] === value && v.inStock && matches(v, selection, key));
}

/**
 * Escolhe uma opção. Se a combinação com as escolhas anteriores não existir
 * (ex.: não há "Prateado/18"), as escolhas que não combinam são desfeitas.
 */
export function selectOption(
  variants: PublicVariant[],
  selection: Selection,
  key: Dimension,
  value: string,
): Selection {
  const next: Selection = { ...selection, [key]: value };
  for (const other of Object.keys(next) as Dimension[]) {
    if (other === key) continue;
    const combinationExists = variants.some((v) => v[key] === value && v[other] === next[other]);
    if (!combinationExists) delete next[other];
  }
  return next;
}

/** A variação escolhida, quando todos os grupos têm uma opção marcada. */
export function findSelectedVariant(
  variants: PublicVariant[],
  groups: OptionGroup[],
  selection: Selection,
): PublicVariant | null {
  if (groups.some((group) => !selection[group.key])) {
    // Produto sem nenhum atributo (variação única): ela é a escolhida
    return groups.length === 0 ? (variants[0] ?? null) : null;
  }
  return variants.find((v) => matches(v, selection)) ?? null;
}

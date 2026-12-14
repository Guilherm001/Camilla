import type { PublicVariant } from '@loja/shared';
import {
  isOptionInStock,
  type Dimension,
  type OptionGroup,
  type Selection,
} from '../variant-picker';

type VariantSelectorProps = {
  variants: PublicVariant[];
  groups: OptionGroup[];
  selection: Selection;
  onSelect: (key: Dimension, value: string) => void;
};

/**
 * Um grupo de botões para cada atributo (Cor, Modelo, Tamanho).
 * Opções sem estoque continuam clicáveis (a pessoa vê "Esgotado"), mas aparecem riscadas.
 */
export function VariantSelector({ variants, groups, selection, onSelect }: VariantSelectorProps) {
  return (
    <div className="flex flex-col gap-5">
      {groups.map((group) => (
        // fieldset + legend: o leitor de tela anuncia "Cor, grupo" antes das opções
        <fieldset key={group.key}>
          <legend className="text-sm font-semibold text-stone-700">
            {group.label}
            {selection[group.key] && (
              <span className="font-normal text-stone-500">: {selection[group.key]}</span>
            )}
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {group.values.map((value) => {
              const selected = selection[group.key] === value;
              const inStock = isOptionInStock(variants, selection, group.key, value);
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => onSelect(group.key, value)}
                  aria-pressed={selected}
                  aria-label={inStock ? value : `${value} (esgotado)`}
                  className={`min-h-11 min-w-11 rounded-full border px-4 text-sm font-semibold transition-colors ${
                    selected
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-stone-300 bg-white text-stone-800 hover:border-brand-400'
                  } ${inStock ? '' : 'line-through decoration-1 opacity-60'}`}
                >
                  {value}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

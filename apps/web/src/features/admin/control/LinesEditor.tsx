import { TrashIcon } from '../../../components/ui/icons';
import { formatMoney } from '../../../lib/money';
import { lineTotal, parseQuantity, type LineErrors, type LineValues } from './sale-form';

/**
 * As peças da venda (ou da compra): quantidade e preço editáveis, total da linha e
 * remover. Na venda, avisa quando a quantidade passa do estoque.
 */
export function LinesEditor({
  lines,
  errors,
  priceLabel,
  checkStock,
  onChange,
}: {
  lines: LineValues[];
  errors: LineErrors;
  priceLabel: string;
  checkStock: boolean;
  onChange: (lines: LineValues[]) => void;
}) {
  const update = (key: string, changes: Partial<LineValues>) =>
    onChange(lines.map((line) => (line.key === key ? { ...line, ...changes } : line)));

  return (
    <ul className="flex flex-col divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white">
      {lines.map((line) => {
        const lineErrors = errors[line.key] ?? {};
        const quantity = parseQuantity(line.quantity);
        const overStock =
          checkStock && line.stock !== null && quantity !== null && quantity > line.stock;
        return (
          <li key={line.key} className="flex flex-col gap-2 p-3">
            <div className="flex items-start justify-between gap-2">
              {line.variantId ? (
                <p className="text-sm text-stone-900">
                  <span className="font-semibold">{line.name}</span>
                  {line.variantLabel && (
                    <span className="text-stone-500"> · {line.variantLabel}</span>
                  )}
                </p>
              ) : (
                <label className="flex flex-1 flex-col gap-1 text-xs font-semibold text-stone-600">
                  Item (fora do catálogo)
                  <input
                    value={line.name}
                    maxLength={120}
                    placeholder="Ex.: Kit presente"
                    aria-invalid={lineErrors.name ? true : undefined}
                    onChange={(e) => update(line.key, { name: e.target.value })}
                    className={`h-11 rounded-xl border px-3 text-base font-normal text-stone-900 ${
                      lineErrors.name ? 'border-red-400' : 'border-stone-300'
                    }`}
                  />
                  {lineErrors.name && <span className="text-red-700">{lineErrors.name}</span>}
                </label>
              )}
              <button
                type="button"
                aria-label={`Remover ${line.name || 'item'}`}
                onClick={() => onChange(lines.filter((other) => other.key !== line.key))}
                className="rounded-full p-2 text-stone-500 hover:bg-red-50 hover:text-red-700"
              >
                <TrashIcon className="size-5" />
              </button>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex w-24 flex-col gap-1 text-xs font-semibold text-stone-600">
                Quantidade
                <input
                  inputMode="numeric"
                  value={line.quantity}
                  aria-invalid={lineErrors.quantity ? true : undefined}
                  onChange={(e) =>
                    update(line.key, { quantity: e.target.value.replace(/\D/g, '') })
                  }
                  className={`h-11 rounded-xl border px-3 text-base font-normal text-stone-900 ${
                    lineErrors.quantity ? 'border-red-400' : 'border-stone-300'
                  }`}
                />
              </label>
              <label className="flex w-32 flex-col gap-1 text-xs font-semibold text-stone-600">
                {priceLabel} (R$)
                <input
                  inputMode="decimal"
                  value={line.price}
                  placeholder="0,00"
                  aria-invalid={lineErrors.price ? true : undefined}
                  onChange={(e) => update(line.key, { price: e.target.value })}
                  className={`h-11 rounded-xl border px-3 text-base font-normal text-stone-900 ${
                    lineErrors.price ? 'border-red-400' : 'border-stone-300'
                  }`}
                />
              </label>
              <p className="ml-auto pb-2 text-sm font-semibold text-stone-900 tabular-nums">
                {formatMoney(lineTotal(line))}
              </p>
            </div>
            {(lineErrors.quantity || lineErrors.price) && (
              <p className="text-xs text-red-700">{lineErrors.quantity ?? lineErrors.price}</p>
            )}
            {overStock && (
              <p className="text-xs text-amber-800">
                Só há {line.stock} no estoque. Se a peça existe, ajuste o estoque antes de salvar.
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

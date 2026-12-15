import { useEffect, useRef, useState } from 'react';
import { LOW_STOCK_THRESHOLD, variantLabel, type AdminStockVariant } from '@loja/shared';
import { adjustStock } from '../../../api/admin';
import { MinusIcon, PlusIcon } from '../../../components/ui/icons';
import { useRefreshAfterStock } from '../use-admin';

/** Ajuste rápido: as variações do produto com botões − e +, que salvam na hora. */
export function StockAdjuster({
  productId,
  variants,
}: {
  productId: string;
  variants: AdminStockVariant[];
}) {
  const refresh = useRefreshAfterStock();
  const changed = useRef(false);

  // Ao fechar o ajuste, a lista e a vitrine recarregam com os números novos
  useEffect(
    () => () => {
      if (changed.current) void refresh();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao fechar
    [],
  );

  if (variants.length === 0) {
    return <p className="text-sm text-stone-500">Este produto não tem variações.</p>;
  }

  return (
    <ul className="flex flex-col divide-y divide-stone-100">
      {variants.map((variant) => (
        <VariantStock
          key={variant.id}
          productId={productId}
          variant={variant}
          onChange={() => (changed.current = true)}
        />
      ))}
    </ul>
  );
}

function VariantStock({
  productId,
  variant,
  onChange,
}: {
  productId: string;
  variant: AdminStockVariant;
  onChange: () => void;
}) {
  // O número muda na hora do toque; o servidor confirma em seguida
  const [stock, setStock] = useState(variant.stock);
  const [error, setError] = useState<string>();
  const pending = useRef(0);

  async function change(delta: number) {
    setError(undefined);
    setStock((s) => s + delta);
    pending.current += 1;
    onChange();
    try {
      const saved = await adjustStock(productId, variant.id, delta);
      // Com vários toques seguidos, só a última resposta vale (as outras chegam "atrasadas")
      if (pending.current === 1) setStock(saved.stock);
    } catch (err) {
      setStock((s) => s - delta);
      setError(err instanceof Error ? err.message : 'Não foi possível salvar. Tente de novo.');
    } finally {
      pending.current -= 1;
    }
  }

  const label = variantLabel(variant) ?? 'Única';
  const tone =
    stock === 0
      ? 'text-red-700'
      : stock <= LOW_STOCK_THRESHOLD
        ? 'text-amber-700'
        : 'text-stone-900';

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-stone-800">{label}</p>
        {!variant.isActive && <p className="text-xs text-stone-500">Fora da vitrine</p>}
        {error && (
          <p className="text-xs text-red-700" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => void change(-1)}
          disabled={stock <= 0}
          aria-label={`Tirar 1 do estoque de ${label}`}
          className="flex size-11 items-center justify-center rounded-full border border-brand-200 text-brand-700 active:bg-brand-100 disabled:border-stone-200 disabled:text-stone-300"
        >
          <MinusIcon className="size-5" />
        </button>
        <output
          aria-live="polite"
          aria-label={`Estoque de ${label}`}
          className={`w-12 text-center text-lg font-bold tabular-nums ${tone}`}
        >
          {stock}
        </output>
        <button
          type="button"
          onClick={() => void change(1)}
          aria-label={`Somar 1 ao estoque de ${label}`}
          className="flex size-11 items-center justify-center rounded-full border border-brand-200 text-brand-700 active:bg-brand-100"
        >
          <PlusIcon className="size-5" />
        </button>
      </div>
    </li>
  );
}

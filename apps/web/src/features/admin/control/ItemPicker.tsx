import { useState } from 'react';
import { variantLabel, type AdminProductRow } from '@loja/shared';
import { SearchField } from '../../../components/ui/SearchField';
import { Spinner } from '../../../components/ui/Spinner';
import { formatMoney } from '../../../lib/money';
import { useDebouncedValue } from '../../../lib/use-debounced-value';
import { useAdminProducts } from '../use-admin';

export type PickedItem = {
  variantId: string;
  name: string;
  variantLabel: string | null;
  stock: number;
  priceCents: number;
};

/** Busca uma peça do catálogo (pelo nome) e escolhe a variação. */
export function ItemPicker({ onPick }: { onPick: (item: PickedItem) => void }) {
  const [text, setText] = useState('');
  const search = useDebouncedValue(text.trim(), 300);
  const products = useAdminProducts({ search: search || undefined, pageSize: 6 });

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-brand-200 bg-brand-50/40 p-3">
      <SearchField
        label="Buscar peça do catálogo"
        placeholder="Buscar peça pelo nome"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {products.isPending ? (
        <Spinner className="mx-auto size-6" />
      ) : products.isError ? (
        <p className="text-sm text-red-700">Não foi possível buscar as peças.</p>
      ) : products.data.items.length === 0 ? (
        <p className="text-sm text-stone-600">Nenhuma peça encontrada.</p>
      ) : (
        <ul className={`flex flex-col gap-2 ${products.isPlaceholderData ? 'opacity-60' : ''}`}>
          {products.data.items.map((product) => (
            <ProductOption key={product.id} product={product} onPick={onPick} />
          ))}
        </ul>
      )}
    </div>
  );
}

function ProductOption({
  product,
  onPick,
}: {
  product: AdminProductRow;
  onPick: (item: PickedItem) => void;
}) {
  const priceCents = product.promoPriceCents ?? product.priceCents;
  return (
    <li className="rounded-xl bg-white p-3">
      <div className="flex items-center gap-3">
        {product.image ? (
          <img src={product.image.url} alt="" className="size-10 rounded-lg object-cover" />
        ) : (
          <span className="size-10 rounded-lg bg-brand-50" aria-hidden />
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-stone-900">{product.name}</p>
          <p className="text-xs text-stone-500">
            {formatMoney(priceCents)}
            {!product.isActive && ' · fora da vitrine'}
          </p>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {product.variants.map((variant) => {
          const label = variantLabel(variant);
          return (
            <button
              key={variant.id}
              type="button"
              onClick={() =>
                onPick({
                  variantId: variant.id,
                  name: product.name,
                  variantLabel: label,
                  stock: variant.stock,
                  priceCents,
                })
              }
              className="min-h-10 rounded-full border border-brand-200 px-3 text-sm text-stone-800 hover:border-brand-500 hover:bg-brand-50"
            >
              <span className="font-semibold">+ {label ?? 'Adicionar'}</span>
              <span
                className={`ml-1.5 text-xs ${variant.stock === 0 ? 'text-red-700' : 'text-stone-500'}`}
              >
                {variant.stock} em estoque
              </span>
            </button>
          );
        })}
      </div>
    </li>
  );
}

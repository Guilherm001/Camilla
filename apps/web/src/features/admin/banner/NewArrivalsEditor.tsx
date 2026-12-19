import { useState, type ReactNode } from 'react';
import { NEW_ARRIVALS_LIMIT, type AdminProductRow, type FeaturedProduct } from '@loja/shared';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { SearchField } from '../../../components/ui/SearchField';
import { PageSpinner, Spinner } from '../../../components/ui/Spinner';
import { formatMoney } from '../../../lib/money';
import { useDebouncedValue } from '../../../lib/use-debounced-value';
import { ArrowButton } from '../components/ReorderList';
import { useAdminProducts, useNewArrivals, useSaveNewArrivals } from '../use-admin';

/** O que a lista precisa de cada peça (vem da lista salva ou da busca). */
type Piece = {
  id: string;
  name: string;
  imageUrl: string | null;
  priceCents: number;
  inStock: boolean;
  isActive: boolean;
};

const fromSaved = (p: FeaturedProduct): Piece => ({
  id: p.id,
  name: p.name,
  imageUrl: p.image?.url ?? null,
  priceCents: p.promoPriceCents ?? p.priceCents,
  inStock: p.inStock,
  isActive: p.isActive,
});

const fromSearch = (p: AdminProductRow): Piece => ({
  id: p.id,
  name: p.name,
  imageUrl: p.image?.url ?? null,
  priceCents: p.promoPriceCents ?? p.priceCents,
  inStock: p.totalStock > 0,
  isActive: p.isActive,
});

/**
 * Seção "Novidades" da página inicial: a vendedora põe, tira e ordena as peças.
 * Peça cadastrada entra no topo sozinha. Nada muda na loja até tocar em "Salvar".
 */
export function NewArrivalsEditor() {
  const saved = useNewArrivals();
  const save = useSaveNewArrivals();
  // A lista em edição; null = igual à salva
  const [draft, setDraft] = useState<Piece[] | null>(null);

  if (saved.isPending)
    return (
      <Card>
        <PageSpinner />
      </Card>
    );
  if (saved.isError) {
    return (
      <Card>
        <Alert>Não foi possível carregar as novidades.</Alert>
      </Card>
    );
  }

  const savedList = saved.data.map(fromSaved);
  const list = draft ?? savedList;
  const changed =
    draft !== null && list.map((p) => p.id).join() !== savedList.map((p) => p.id).join();
  const soldOut = list.filter((p) => !p.inStock);

  const edit = (next: Piece[]) => {
    save.reset();
    setDraft(next);
  };
  const move = (index: number, delta: -1 | 1) => {
    const next = [...list];
    [next[index], next[index + delta]] = [next[index + delta]!, next[index]!];
    edit(next);
  };

  return (
    <Card>
      <p className="mt-1 mb-4 text-sm text-stone-600">
        A seção “Novidades” da página inicial mostra as primeiras {NEW_ARRIVALS_LIMIT} peças desta
        lista. Peça nova cadastrada entra no topo sozinha. Tire as que esgotaram para a vitrine não
        ficar cheia de peças cinzas.
      </p>

      {list.length === 0 ? (
        <p className="rounded-xl bg-brand-50 px-4 py-6 text-center text-sm text-stone-600">
          Nenhuma peça em Novidades: a seção não aparece na loja. Busque abaixo para adicionar.
        </p>
      ) : (
        <ol className="divide-y divide-stone-100 rounded-xl border border-stone-100">
          {list.map((piece, index) => {
            const outside = index >= NEW_ARRIVALS_LIMIT;
            const detail = [
              formatMoney(piece.priceCents),
              !piece.isActive && 'Desativada (não aparece)',
              piece.isActive && !piece.inStock && 'Esgotada',
              outside && `Fora da seção (passou de ${NEW_ARRIVALS_LIMIT})`,
            ]
              .filter(Boolean)
              .join(' · ');
            return (
              <li key={piece.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
                <span className="w-6 shrink-0 text-center text-sm font-bold text-brand-600 tabular-nums">
                  {index + 1}
                </span>
                <span className="size-11 shrink-0 overflow-hidden rounded-lg bg-brand-50">
                  {piece.imageUrl && (
                    <img src={piece.imageUrl} alt="" className="size-full object-cover" />
                  )}
                </span>
                <span
                  className={`min-w-36 flex-1 ${!piece.isActive || outside ? 'opacity-60' : ''}`}
                >
                  <span className="line-clamp-2 text-sm font-semibold text-stone-900">
                    {piece.name}
                  </span>
                  <span
                    className={`block text-xs ${piece.isActive && !piece.inStock ? 'font-semibold text-red-700' : 'text-stone-500'}`}
                  >
                    {detail}
                  </span>
                </span>
                <span className="ml-auto flex shrink-0 gap-1">
                  <ArrowButton
                    label={`Subir ${piece.name}`}
                    disabled={index === 0 || save.isPending}
                    onClick={() => move(index, -1)}
                    up
                  />
                  <ArrowButton
                    label={`Descer ${piece.name}`}
                    disabled={index === list.length - 1 || save.isPending}
                    onClick={() => move(index, 1)}
                  />
                  <button
                    type="button"
                    aria-label={`Tirar ${piece.name} das novidades`}
                    title="Tirar das novidades"
                    disabled={save.isPending}
                    onClick={() => edit(list.filter((p) => p.id !== piece.id))}
                    className="h-10 rounded-full border border-stone-200 px-3 text-sm font-semibold text-stone-600 hover:bg-stone-50 disabled:opacity-30"
                  >
                    Tirar
                  </button>
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {soldOut.length > 0 && (
        <Button
          variant="ghost"
          className="mt-3 self-start"
          disabled={save.isPending}
          onClick={() => edit(list.filter((p) => p.inStock))}
        >
          Tirar as esgotadas ({soldOut.length})
        </Button>
      )}

      <AddPiece inList={new Set(list.map((p) => p.id))} onAdd={(piece) => edit([piece, ...list])} />

      <div className="mt-4 flex flex-col gap-3">
        {changed ? (
          <div className="flex flex-wrap gap-2">
            <Button
              isLoading={save.isPending}
              onClick={() =>
                save.mutate(
                  list.map((p) => p.id),
                  { onSuccess: () => setDraft(null) },
                )
              }
            >
              Salvar novidades
            </Button>
            <Button variant="ghost" disabled={save.isPending} onClick={() => setDraft(null)}>
              Desfazer
            </Button>
          </div>
        ) : (
          save.isSuccess && (
            <Alert variant="success">Novidades salvas! A loja já mostra assim.</Alert>
          )
        )}
        {save.error && <Alert>{save.error.message}</Alert>}
      </div>
    </Card>
  );
}

function Card({ children }: { children: ReactNode }) {
  return (
    <section className="flex flex-col rounded-2xl border border-brand-100 bg-white p-5 sm:p-6">
      <h2 className="text-lg font-bold text-stone-900">Novidades</h2>
      {children}
    </section>
  );
}

/** Busca uma peça do catálogo para pôr no topo das novidades. */
function AddPiece({ inList, onAdd }: { inList: Set<string>; onAdd: (piece: Piece) => void }) {
  const [text, setText] = useState('');
  const search = useDebouncedValue(text.trim(), 300);
  const products = useAdminProducts({ search: search || undefined, status: 'active', pageSize: 6 });

  return (
    <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-dashed border-brand-200 bg-brand-50/40 p-3">
      <p className="text-sm font-semibold text-stone-800">Adicionar peça às novidades</p>
      <SearchField
        label="Buscar peça para adicionar às novidades"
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
          {products.data.items.map((product) => {
            const piece = fromSearch(product);
            const added = inList.has(product.id);
            return (
              <li key={product.id} className="flex items-center gap-3 rounded-xl bg-white p-3">
                {piece.imageUrl ? (
                  <img src={piece.imageUrl} alt="" className="size-10 rounded-lg object-cover" />
                ) : (
                  <span className="size-10 rounded-lg bg-brand-50" aria-hidden />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-stone-900">
                    {piece.name}
                  </span>
                  <span className="block text-xs text-stone-500">
                    {formatMoney(piece.priceCents)}
                    {!piece.inStock && ' · Esgotada'}
                  </span>
                </span>
                <Button
                  variant={added ? 'ghost' : 'primary'}
                  disabled={added}
                  onClick={() => onAdd(piece)}
                  aria-label={
                    added ? `${piece.name} já está nas novidades` : `Adicionar ${piece.name}`
                  }
                >
                  {added ? 'Já está' : 'Adicionar'}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

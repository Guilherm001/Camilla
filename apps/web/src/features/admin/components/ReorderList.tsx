import { useState, type ReactNode } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { ChevronDownIcon } from '../../../components/ui/icons';

export type ReorderItem = {
  id: string;
  label: string;
  /** Linha pequena embaixo do nome (ex.: "3 produtos", "Esgotado") */
  detail?: ReactNode;
  imageUrl?: string | null;
  /** Aparece mais apagado (ex.: produto desativado) */
  muted?: boolean;
};

/**
 * Lista para organizar a ordem com setinhas ↑ ↓ (funciona bem no celular, onde
 * arrastar com o dedo costuma atrapalhar a rolagem). Nada muda na loja até tocar em
 * "Salvar ordem".
 */
export function ReorderList({
  items,
  onSave,
  isSaving,
  error,
  saved,
}: {
  items: ReorderItem[];
  onSave: (ids: string[]) => void;
  isSaving: boolean;
  error?: string;
  /** Mostra "Ordem salva!" depois de salvar */
  saved: boolean;
}) {
  // A ordem em edição; null = igual à que veio do servidor
  const [draft, setDraft] = useState<string[] | null>(null);
  const byId = new Map(items.map((item) => [item.id, item]));
  const order = (draft ?? items.map((item) => item.id)).filter((id) => byId.has(id));
  const changed = draft !== null && order.join() !== items.map((item) => item.id).join();

  function move(index: number, delta: -1 | 1) {
    const next = [...order];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target]!, next[index]!];
    setDraft(next);
  }

  return (
    <div className="flex flex-col gap-3">
      <ol className="divide-y divide-stone-100 rounded-xl border border-stone-100">
        {order.map((id, index) => {
          const item = byId.get(id)!;
          return (
            <li key={id} className="flex items-center gap-3 px-3 py-2">
              <span className="w-6 shrink-0 text-center text-sm font-bold text-brand-600 tabular-nums">
                {index + 1}
              </span>
              {item.imageUrl !== undefined && (
                <span className="size-11 shrink-0 overflow-hidden rounded-lg bg-brand-50">
                  {item.imageUrl && (
                    <img src={item.imageUrl} alt="" className="size-full object-cover" />
                  )}
                </span>
              )}
              <span className={`min-w-0 flex-1 ${item.muted ? 'opacity-60' : ''}`}>
                <span className="block truncate text-sm font-semibold text-stone-900">
                  {item.label}
                </span>
                {item.detail && <span className="block text-xs text-stone-500">{item.detail}</span>}
              </span>
              <span className="flex shrink-0 gap-1">
                <ArrowButton
                  label={`Subir ${item.label}`}
                  disabled={index === 0 || isSaving}
                  onClick={() => move(index, -1)}
                  up
                />
                <ArrowButton
                  label={`Descer ${item.label}`}
                  disabled={index === order.length - 1 || isSaving}
                  onClick={() => move(index, 1)}
                />
              </span>
            </li>
          );
        })}
      </ol>

      {changed ? (
        <div className="flex flex-wrap gap-2">
          <Button isLoading={isSaving} onClick={() => onSave(order)}>
            Salvar ordem
          </Button>
          <Button variant="ghost" disabled={isSaving} onClick={() => setDraft(null)}>
            Desfazer
          </Button>
        </div>
      ) : (
        saved && <Alert variant="success">Ordem salva! A loja já mostra assim.</Alert>
      )}
      {error && <Alert>{error}</Alert>}
    </div>
  );
}

export function ArrowButton({
  label,
  disabled,
  onClick,
  up = false,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  up?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-10 items-center justify-center rounded-full border border-brand-200 text-brand-700 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-30"
    >
      <ChevronDownIcon className={`size-5 ${up ? 'rotate-180' : ''}`} />
    </button>
  );
}

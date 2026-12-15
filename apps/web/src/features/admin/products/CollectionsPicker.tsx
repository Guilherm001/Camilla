import { Link } from 'react-router';
import { MAX_COLLECTIONS_PER_PRODUCT } from '@loja/shared';
import { CheckboxField } from '../../../components/ui/CheckboxField';
import { useAdminCollections } from '../use-admin';

type Props = {
  value: string[];
  onChange: (ids: string[]) => void;
  error?: string;
};

/** Caixinhas para escolher as coleções do produto (Natal, Dia das Mães...). */
export function CollectionsPicker({ value, onChange, error }: Props) {
  const collections = useAdminCollections();

  if (collections.isPending) return <p className="text-sm text-stone-500">Carregando coleções…</p>;
  if (collections.isError) {
    return (
      <p className="text-sm text-red-700">
        Não foi possível carregar as coleções. As que o produto já tem continuam salvas.
      </p>
    );
  }
  if (collections.data.length === 0) {
    return (
      <p className="text-sm text-stone-600">
        Nenhuma coleção criada ainda.{' '}
        <Link to="/admin/colecoes" className="font-semibold text-brand-700 underline">
          Criar uma coleção
        </Link>
      </p>
    );
  }

  const selected = new Set(value);
  const full = selected.size >= MAX_COLLECTIONS_PER_PRODUCT;

  function toggle(id: string, checked: boolean) {
    onChange(checked ? [...value, id] : value.filter((v) => v !== id));
  }

  return (
    <fieldset>
      <legend className="sr-only">Coleções do produto</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {collections.data.map((c) => (
          <CheckboxField
            key={c.id}
            label={c.name}
            description={c.isActive ? undefined : 'Desligada: não aparece na loja agora'}
            checked={selected.has(c.id)}
            disabled={full && !selected.has(c.id)}
            onChange={(e) => toggle(c.id, e.target.checked)}
          />
        ))}
      </div>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </fieldset>
  );
}

import { Link } from 'react-router';
import { Alert } from '../../../components/ui/Alert';
import { PageSpinner } from '../../../components/ui/Spinner';
import { formatMoney } from '../../../lib/money';
import { ReorderList } from '../components/ReorderList';
import { useFeatured, useReorderFeatured } from '../use-admin';

/** Quantos destaques a página inicial mostra (igual à API: HIGHLIGHTS_LIMIT). */
const HIGHLIGHTS_LIMIT = 12;

/** Ordem da fileira "Destaques" da página inicial. */
export function FeaturedOrder() {
  const featured = useFeatured();
  const reorder = useReorderFeatured();

  return (
    <section className="rounded-2xl border border-brand-100 bg-white p-5 sm:p-6">
      <h2 className="text-lg font-bold text-stone-900">Ordem dos destaques</h2>
      <p className="mt-1 mb-4 text-sm text-stone-600">
        A fileira “Destaques” da página inicial aparece nesta ordem (até {HIGHLIGHTS_LIMIT} peças).
        Para colocar ou tirar uma peça, marque “Destaque na página inicial” no{' '}
        <Link to="/admin/produtos" className="font-semibold text-brand-700 hover:underline">
          cadastro do produto
        </Link>
        . Peça nova marcada entra no fim da lista.
      </p>

      {featured.isPending ? (
        <PageSpinner />
      ) : featured.isError ? (
        <Alert>Não foi possível carregar os destaques.</Alert>
      ) : featured.data.length === 0 ? (
        <p className="rounded-xl bg-brand-50 px-4 py-6 text-center text-sm text-stone-600">
          Nenhuma peça marcada como destaque. Enquanto isso, a loja mostra as mais vendidas.
        </p>
      ) : (
        <ReorderList
          items={featured.data.map((product, index) => ({
            id: product.id,
            label: product.name,
            imageUrl: product.image?.url ?? null,
            muted: !product.isActive || index >= HIGHLIGHTS_LIMIT,
            detail: [
              formatMoney(product.promoPriceCents ?? product.priceCents),
              !product.isActive && 'Desativado (não aparece)',
              product.isActive && !product.inStock && 'Esgotado',
              index >= HIGHLIGHTS_LIMIT && 'Fora da fileira (passou de 12)',
            ]
              .filter(Boolean)
              .join(' · '),
          }))}
          onSave={(ids) => reorder.mutate(ids)}
          isSaving={reorder.isPending}
          saved={reorder.isSuccess}
          error={reorder.error?.message}
        />
      )}
    </section>
  );
}

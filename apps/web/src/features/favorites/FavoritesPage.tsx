import { useEffect } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Alert } from '../../components/ui/Alert';
import { ButtonLink } from '../../components/ui/Button';
import { PageTitle } from '../../components/ui/PageTitle';
import { HeartIcon } from '../../components/ui/icons';
import { getFavorites } from '../../api/catalog';
import { ProductGrid, ProductGridSkeleton } from '../catalog/components/ProductGrid';
import { favoriteActions, useFavoriteIds } from './use-favorites';

/** /favoritos — as peças que a cliente salvou neste aparelho. */
export function FavoritesPage() {
  const ids = useFavoriteIds();
  const favorites = useQuery({
    queryKey: ['catalog', 'favorites', ids],
    queryFn: () => getFavorites(ids),
    enabled: ids.length > 0,
    // Ao desmarcar um coração, a lista atual fica na tela enquanto atualiza
    placeholderData: keepPreviousData,
  });

  // Produto que saiu da loja some da lista (a resposta só traz os que estão à venda)
  useEffect(() => {
    if (favorites.isSuccess && !favorites.isPlaceholderData) {
      favoriteActions.keepOnly(favorites.data.map((p) => p.id));
    }
  }, [favorites.isSuccess, favorites.isPlaceholderData, favorites.data]);

  // Ao desmarcar um coração aqui, o card some na hora (sem esperar a busca)
  const products = favorites.data?.filter((p) => ids.includes(p.id)) ?? [];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-10">
      <PageTitle title="Meus favoritos" />
      <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">Meus favoritos</h1>
      <p className="mt-1 text-sm text-stone-600">
        Ficam guardados neste aparelho. Toque no ♡ de qualquer peça para salvar ou tirar.
      </p>

      <div className="mt-6">
        {ids.length === 0 ? (
          <div className="rounded-2xl border border-brand-100 bg-white px-4 py-12 text-center">
            <HeartIcon className="mx-auto size-10 text-brand-300" />
            <p className="mt-3 text-stone-700">Você ainda não salvou nenhuma peça.</p>
            <ButtonLink to="/produtos" className="mt-5">
              Ver produtos
            </ButtonLink>
          </div>
        ) : favorites.isPending ? (
          <ProductGridSkeleton count={Math.min(ids.length, 8)} />
        ) : favorites.isError ? (
          <Alert>Não foi possível carregar os favoritos. Tente novamente.</Alert>
        ) : (
          <ProductGrid products={products} />
        )}
      </div>
    </div>
  );
}

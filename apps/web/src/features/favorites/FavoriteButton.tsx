import { HeartIcon } from '../../components/ui/icons';
import { favoriteActions, useIsFavorite } from './use-favorites';

/** Coração para salvar o produto nos favoritos. */
export function FavoriteButton({
  productId,
  productName,
  className = '',
}: {
  productId: string;
  productName: string;
  className?: string;
}) {
  const active = useIsFavorite(productId);
  return (
    <button
      type="button"
      onClick={() => favoriteActions.toggle(productId)}
      aria-pressed={active}
      aria-label={
        active ? `Tirar ${productName} dos favoritos` : `Salvar ${productName} nos favoritos`
      }
      title={active ? 'Tirar dos favoritos' : 'Salvar nos favoritos'}
      className={`flex items-center justify-center rounded-full bg-white/90 text-brand-600 shadow-sm transition-transform hover:scale-110 active:scale-95 ${className}`}
    >
      <HeartIcon className="size-5" fill={active ? 'currentColor' : 'none'} />
    </button>
  );
}

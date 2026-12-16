import { Link } from 'react-router';
import type { ProductCard as ProductCardData } from '@loja/shared';
import { ImageIcon } from '../../../components/ui/icons';
import { FavoriteButton } from '../../favorites/FavoriteButton';
import { PriceTag, discountPercent } from './PriceTag';

export function ProductCard({ product }: { product: ProductCardData }) {
  const discount = discountPercent(product.priceCents, product.promoPriceCents);

  // O coração fica FORA do link (botão dentro de link não é permitido no HTML)
  return (
    <div className="group relative flex w-full">
      <Link
        to={`/produto/${product.slug}`}
        className="flex w-full flex-col overflow-hidden rounded-2xl border border-brand-100 bg-white transition-shadow hover:shadow-lg hover:shadow-brand-100"
      >
        <div className="relative aspect-square overflow-hidden bg-brand-50">
          {product.image ? (
            <img
              src={product.image.url}
              alt={product.image.alt ?? product.name}
              loading="lazy"
              className={`size-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                product.inStock ? '' : 'opacity-60 grayscale'
              }`}
            />
          ) : (
            <div className="flex size-full items-center justify-center">
              <ImageIcon className="size-10 text-brand-200" />
            </div>
          )}
          <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
            {!product.inStock && (
              <span className="rounded-full bg-stone-800 px-2.5 py-0.5 text-xs font-semibold text-white">
                Esgotado
              </span>
            )}
            {product.inStock && discount !== null && (
              <span className="rounded-full bg-brand-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                -{discount}%
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-1 p-3 sm:p-4">
          <h3 className="line-clamp-2 text-sm font-semibold text-stone-900 sm:text-base">
            {product.name}
          </h3>
          <p className="line-clamp-1 text-[11px] font-semibold tracking-wide text-brand-500 uppercase">
            {product.category.name}
          </p>
          <div className="mt-auto pt-1">
            <PriceTag priceCents={product.priceCents} promoPriceCents={product.promoPriceCents} />
          </div>
        </div>
      </Link>
      <FavoriteButton
        productId={product.id}
        productName={product.name}
        className="absolute top-2 right-2 size-9"
      />
    </div>
  );
}

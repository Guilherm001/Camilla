import type { ProductCard as ProductCardData } from '@loja/shared';
import { ProductCard } from './ProductCard';

const gridClass = 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4';

/** Grade de produtos: 2 colunas no celular, 3 no tablet, 4 no computador. */
export function ProductGrid({
  products,
  faded = false,
}: {
  products: ProductCardData[];
  faded?: boolean;
}) {
  return (
    <ul className={`${gridClass} transition-opacity ${faded ? 'opacity-60' : ''}`}>
      {products.map((product) => (
        <li key={product.id} className="flex">
          <ProductCard product={product} />
        </li>
      ))}
    </ul>
  );
}

/** "Esqueleto" da grade enquanto os produtos carregam: evita a página pular quando chegam. */
export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className={gridClass} role="status" aria-label="Carregando produtos">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="animate-pulse overflow-hidden rounded-2xl border border-brand-100">
          <div className="aspect-square bg-brand-50" />
          <div className="flex flex-col gap-2 p-4">
            <div className="h-3 w-1/3 rounded bg-brand-50" />
            <div className="h-4 w-3/4 rounded bg-brand-50" />
            <div className="h-4 w-1/2 rounded bg-brand-50" />
          </div>
        </div>
      ))}
    </div>
  );
}

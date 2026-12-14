import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { PRODUCT_SORTS, type ProductSort } from '@loja/shared';
import { Alert } from '../../components/ui/Alert';
import { PageTitle } from '../../components/ui/PageTitle';
import { Pagination } from '../../components/ui/Pagination';
import { SearchField } from '../../components/ui/SearchField';
import { SelectField } from '../../components/ui/SelectField';
import { useDebouncedValue } from '../../lib/use-debounced-value';
import { ProductGrid, ProductGridSkeleton } from './components/ProductGrid';
import { useCategories, useProducts } from './use-catalog';

const SORT_LABELS: Record<ProductSort, string> = {
  newest: 'Novidades',
  price_asc: 'Menor preço',
  price_desc: 'Maior preço',
  name: 'Nome (A-Z)',
};
const SORT_OPTIONS = PRODUCT_SORTS.map((value) => ({ value, label: SORT_LABELS[value] }));

/** Vitrine: /produtos?busca=anel&categoria=aneis&ordem=price_asc&pagina=2 */
export function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const search = params.get('busca') ?? '';
  const category = params.get('categoria') ?? '';
  const sortParam = params.get('ordem') as ProductSort | null;
  const sort = sortParam && PRODUCT_SORTS.includes(sortParam) ? sortParam : 'newest';
  const page = Number(params.get('pagina')) || 1;

  /** Muda um filtro na URL. Qualquer filtro novo volta para a página 1. */
  function setFilter(key: string, value: string, options: { replace?: boolean } = {}) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(key, value);
      else next.delete(key);
      if (key !== 'pagina') next.delete('pagina');
      return next;
    }, options);
  }

  // O voltar/avançar do navegador pode mudar a busca na URL: o campo acompanha
  const [searchText, setSearchText] = useState(search);
  const [lastSearch, setLastSearch] = useState(search);
  if (search !== lastSearch) {
    setLastSearch(search);
    setSearchText(search);
  }
  const debouncedSearch = useDebouncedValue(searchText);
  useEffect(() => {
    const value = debouncedSearch.trim();
    if (value !== search) setFilter('busca', value, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reagir só à busca digitada
  }, [debouncedSearch]);

  const categories = useCategories();
  const products = useProducts({
    search: search || undefined,
    category: category || undefined,
    sort,
    page,
  });

  const categoryName = categories.data?.find((c) => c.slug === category)?.name;
  const title = search ? `Busca: “${search}”` : (categoryName ?? 'Todos os produtos');

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-10">
      <PageTitle title={categoryName ?? 'Produtos'} />
      <meta
        name="description"
        content={`${categoryName ?? 'Colares, brincos, pulseiras e anéis'} na Mylla Acessórios.`}
      />

      <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">{title}</h1>
      {products.data && (
        <p className="mt-1 text-sm text-stone-600" aria-live="polite">
          {products.data.total === 1 ? '1 produto' : `${products.data.total} produtos`}
        </p>
      )}

      {/* Categorias em "chips": no celular rolam para o lado */}
      <nav
        aria-label="Categorias"
        className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]"
      >
        <CategoryChip active={!category} onClick={() => setFilter('categoria', '')}>
          Todos
        </CategoryChip>
        {categories.data?.map((c) => (
          <CategoryChip
            key={c.id}
            active={category === c.slug}
            onClick={() => setFilter('categoria', c.slug)}
          >
            {c.name}
          </CategoryChip>
        ))}
      </nav>

      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_14rem] sm:items-end">
        <SearchField
          label="Buscar produtos"
          placeholder="O que você procura?"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
        />
        <SelectField
          label="Ordenar por"
          placeholder={null}
          options={SORT_OPTIONS}
          value={sort}
          onChange={(event) =>
            setFilter('ordem', event.target.value === 'newest' ? '' : event.target.value)
          }
        />
      </div>

      <div className="mt-6">
        {products.isPending ? (
          <ProductGridSkeleton />
        ) : products.isError ? (
          <Alert>Não foi possível carregar os produtos. Tente novamente.</Alert>
        ) : products.data.items.length === 0 ? (
          <div className="rounded-2xl border border-brand-100 bg-white px-4 py-12 text-center">
            <p className="font-script text-4xl text-brand-500">Ops!</p>
            <p className="mt-2 text-stone-700">Não encontramos produtos com esses filtros.</p>
            <Link
              to="/produtos"
              className="mt-4 inline-block font-semibold text-brand-700 underline"
            >
              Ver todos os produtos
            </Link>
          </div>
        ) : (
          <>
            <ProductGrid products={products.data.items} faded={products.isPlaceholderData} />
            <Pagination
              page={products.data.page}
              totalPages={products.data.totalPages}
              onChange={(next) => setFilter('pagina', String(next))}
            />
          </>
        )}
      </div>
    </div>
  );
}

function CategoryChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
        active
          ? 'border-brand-600 bg-brand-600 text-white'
          : 'border-brand-200 bg-white text-stone-700 hover:border-brand-400'
      }`}
    >
      {children}
    </button>
  );
}

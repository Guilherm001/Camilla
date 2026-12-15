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
import { useCategories, useCollections, useProducts } from './use-catalog';

const SORT_LABELS: Record<ProductSort, string> = {
  newest: 'Novidades',
  price_asc: 'Menor preço',
  price_desc: 'Maior preço',
  name: 'Nome (A-Z)',
};
const SORT_OPTIONS = PRODUCT_SORTS.map((value) => ({ value, label: SORT_LABELS[value] }));

/** Vitrine: /produtos?busca=anel&categoria=aneis&colecao=natal&ordem=price_asc&pagina=2 */
export function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const search = params.get('busca') ?? '';
  const category = params.get('categoria') ?? '';
  const collection = params.get('colecao') ?? '';
  const sortParam = params.get('ordem') as ProductSort | null;
  const sort = sortParam && PRODUCT_SORTS.includes(sortParam) ? sortParam : 'newest';
  const page = Number(params.get('pagina')) || 1;

  /** Muda filtros na URL ('' apaga). Qualquer filtro novo volta para a página 1. */
  function setFilters(changes: Record<string, string>, options: { replace?: boolean } = {}) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      if (!('pagina' in changes)) next.delete('pagina');
      return next;
    }, options);
  }
  const setFilter = (key: string, value: string, options?: { replace?: boolean }) =>
    setFilters({ [key]: value }, options);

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
  const collections = useCollections();
  const products = useProducts({
    search: search || undefined,
    category: category || undefined,
    collection: collection || undefined,
    sort,
    page,
  });

  const categoryName = categories.data?.find((c) => c.slug === category)?.name;
  const collectionName = collections.data?.find((c) => c.slug === collection)?.name;
  // Link antigo de uma campanha que já acabou (coleção desligada ou excluída)
  const collectionEnded = Boolean(collection) && collections.isSuccess && !collectionName;
  // Na coleção, a categoria vira um filtro dentro dela: "Natal · Colares"
  const pageName =
    [collectionName, categoryName].filter(Boolean).join(' · ') ||
    (collection ? 'Coleção' : 'Produtos');
  const title = search
    ? `Busca: “${search}”`
    : pageName === 'Produtos'
      ? 'Todos os produtos'
      : pageName;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-10">
      <PageTitle title={pageName} />
      <meta
        name="description"
        content={`${pageName === 'Produtos' ? 'Colares, brincos, pulseiras e anéis' : pageName} na Mylla Acessórios.`}
      />

      {collectionName && (
        <p className="text-sm font-semibold tracking-wide text-brand-600 uppercase">Coleção</p>
      )}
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
        <CategoryChip
          active={!category && !collection}
          onClick={() => setFilters({ categoria: '', colecao: '' })}
        >
          Todos
        </CategoryChip>
        {/* Coleções ligadas (campanhas) vêm primeiro, com um brilho para se destacar */}
        {collections.data?.map((c) => (
          <CategoryChip
            key={c.id}
            active={collection === c.slug}
            onClick={() => setFilters({ colecao: c.slug, categoria: '' })}
          >
            {`✨ ${c.name}`}
          </CategoryChip>
        ))}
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
            <p className="mt-2 text-stone-700">
              {collectionEnded
                ? 'Esta coleção não está mais disponível, mas temos muitas outras peças lindas.'
                : 'Não encontramos produtos com esses filtros.'}
            </p>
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

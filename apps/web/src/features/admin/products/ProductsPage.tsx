import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { AdminProductRow } from '@loja/shared';
import { Alert } from '../../../components/ui/Alert';
import { ButtonLink } from '../../../components/ui/Button';
import { PageTitle } from '../../../components/ui/PageTitle';
import { Pagination } from '../../../components/ui/Pagination';
import { SearchField } from '../../../components/ui/SearchField';
import { SelectField } from '../../../components/ui/SelectField';
import { PageSpinner } from '../../../components/ui/Spinner';
import { ImageIcon, PlusIcon } from '../../../components/ui/icons';
import { formatMoney } from '../../../lib/money';
import { useDebouncedValue } from '../../../lib/use-debounced-value';
import { AdminHeader } from '../AdminLayout';
import { useAdminCategories, useAdminProducts } from '../use-admin';

const STATUS_OPTIONS = [
  { value: 'all', label: 'Todos' },
  { value: 'active', label: 'Ativos' },
  { value: 'inactive', label: 'Inativos' },
];

type Status = 'all' | 'active' | 'inactive';

export function ProductsPage() {
  // Os filtros moram na URL (?busca=anel&status=active&pagina=2)
  const [params, setParams] = useSearchParams();
  const search = params.get('busca') ?? '';
  const category = params.get('categoria') ?? '';
  const status = (params.get('status') ?? 'all') as Status;
  const page = Number(params.get('pagina')) || 1;

  /** Muda um filtro e volta para a página 1 (exceto quando é a própria página que muda). */
  function setFilter(key: string, value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value && value !== 'all') next.set(key, value);
        else next.delete(key);
        if (key !== 'pagina') next.delete('pagina');
        return next;
      },
      { replace: key === 'busca' }, // digitar não deve encher o histórico do "voltar"
    );
  }

  // O campo de busca atualiza na hora; a URL (e a API) só depois de uma pausa
  const [searchText, setSearchText] = useState(search);
  const debouncedSearch = useDebouncedValue(searchText);
  useEffect(() => {
    if (debouncedSearch.trim() !== search) setFilter('busca', debouncedSearch.trim());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reagir só à busca digitada
  }, [debouncedSearch]);

  const categories = useAdminCategories();
  const products = useAdminProducts({
    search: search || undefined,
    category: category || undefined,
    status,
    page,
  });

  const hasFilters = Boolean(search || category || status !== 'all');

  return (
    <>
      <PageTitle title="Produtos · Painel admin" />
      <AdminHeader
        title="Produtos"
        description={
          products.data
            ? `${products.data.total} produto(s) ${hasFilters ? 'encontrado(s)' : 'cadastrado(s)'}`
            : undefined
        }
        action={
          <ButtonLink to="/admin/produtos/novo">
            <PlusIcon className="size-5" /> Novo produto
          </ButtonLink>
        }
      />

      <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr] sm:items-end">
        <SearchField
          label="Buscar produtos"
          placeholder="Buscar por nome, descrição ou código"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
        />
        <SelectField
          label="Categoria"
          placeholder="Todas"
          options={(categories.data ?? []).map((c) => ({ value: c.slug, label: c.name }))}
          value={category}
          onChange={(event) => setFilter('categoria', event.target.value)}
        />
        <SelectField
          label="Situação"
          placeholder={null}
          options={STATUS_OPTIONS}
          value={status}
          onChange={(event) => setFilter('status', event.target.value)}
        />
      </div>

      <div className="mt-6">
        {products.isPending ? (
          <PageSpinner />
        ) : products.isError ? (
          <Alert>Não foi possível carregar os produtos. Tente novamente.</Alert>
        ) : products.data.items.length === 0 ? (
          <p className="rounded-2xl border border-brand-100 bg-white px-4 py-10 text-center text-stone-600">
            {hasFilters
              ? 'Nenhum produto encontrado com esses filtros.'
              : 'Nenhum produto cadastrado ainda.'}
          </p>
        ) : (
          <>
            <ul
              className={`flex flex-col gap-3 transition-opacity ${products.isPlaceholderData ? 'opacity-60' : ''}`}
            >
              {products.data.items.map((product) => (
                <ProductRow key={product.id} product={product} />
              ))}
            </ul>
            <Pagination
              page={products.data.page}
              totalPages={products.data.totalPages}
              onChange={(next) => setFilter('pagina', String(next))}
            />
          </>
        )}
      </div>
    </>
  );
}

function ProductRow({ product }: { product: AdminProductRow }) {
  const outOfStock = product.totalStock === 0;

  return (
    <li>
      <Link
        to={`/admin/produtos/${product.id}`}
        className="flex items-center gap-4 rounded-2xl border border-brand-100 bg-white p-3 transition-colors hover:border-brand-300 sm:p-4"
      >
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-brand-50">
          {product.image ? (
            <img src={product.image.url} alt="" className="size-full object-cover" loading="lazy" />
          ) : (
            <ImageIcon className="size-6 text-brand-300" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate font-semibold text-stone-900">{product.name}</p>
            {product.isFeatured && (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                ⭐ Destaque
              </span>
            )}
            {!product.isActive && (
              <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-600">
                Inativo
              </span>
            )}
          </div>
          <p className="text-sm text-stone-500">
            {product.category.name} · {product.variantCount} variação(ões)
          </p>
          <p
            className={`text-sm sm:hidden ${outOfStock ? 'font-semibold text-red-700' : 'text-stone-500'}`}
          >
            {outOfStock ? 'Sem estoque' : `${product.totalStock} em estoque`}
          </p>
        </div>

        <div className="hidden w-28 text-right text-sm sm:block">
          <p className={outOfStock ? 'font-semibold text-red-700' : 'text-stone-600'}>
            {outOfStock ? 'Sem estoque' : `${product.totalStock} em estoque`}
          </p>
        </div>

        <div className="shrink-0 text-right">
          {product.promoPriceCents !== null ? (
            <>
              <p className="text-xs text-stone-400 line-through">
                {formatMoney(product.priceCents)}
              </p>
              <p className="font-bold text-brand-700">{formatMoney(product.promoPriceCents)}</p>
            </>
          ) : (
            <p className="font-bold text-stone-900">{formatMoney(product.priceCents)}</p>
          )}
        </div>
      </Link>
    </li>
  );
}

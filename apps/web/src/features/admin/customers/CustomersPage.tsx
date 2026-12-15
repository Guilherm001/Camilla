import { useEffect, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { AdminCustomer } from '@loja/shared';
import { Alert } from '../../../components/ui/Alert';
import { PageTitle } from '../../../components/ui/PageTitle';
import { Pagination } from '../../../components/ui/Pagination';
import { SearchField } from '../../../components/ui/SearchField';
import { PageSpinner } from '../../../components/ui/Spinner';
import { formatPhone } from '../../../lib/format';
import { useDebouncedValue } from '../../../lib/use-debounced-value';
import { AdminHeader } from '../AdminLayout';
import { useAdminCustomers } from '../use-admin';
import { StoreCustomers } from '../control/StoreCustomers';

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' });

/**
 * Clientes: as que se cadastraram no site (só visualização: cada cliente cuida dos
 * próprios dados em "Minha conta", LGPD) e as que a vendedora cadastra para as
 * vendas fora do site.
 */
export function CustomersPage() {
  const [params, setParams] = useSearchParams();
  const mine = params.get('tipo') === 'minhas';

  return (
    <>
      <PageTitle title="Clientes · Painel admin" />
      <AdminHeader
        title="Clientes"
        description="Clique em “Ver compras” para ver tudo o que a cliente já comprou, no site e por fora."
      />
      <div className="mb-5 flex gap-2" role="tablist" aria-label="Tipo de cliente">
        {(
          [
            [false, 'Do site'],
            [true, 'Cadastradas por você'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={mine === value}
            onClick={() => setParams(value ? { tipo: 'minhas' } : {}, { replace: true })}
            className={`min-h-11 flex-1 rounded-full border px-4 text-sm font-semibold sm:flex-none ${
              mine === value
                ? 'border-stone-800 bg-stone-800 text-white'
                : 'border-stone-300 bg-white text-stone-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {mine ? <StoreCustomers /> : <SiteCustomers />}
    </>
  );
}

function SiteCustomers() {
  const [params, setParams] = useSearchParams();
  const search = params.get('busca') ?? '';
  const page = Number(params.get('pagina')) || 1;

  const [searchText, setSearchText] = useState(search);
  const debouncedSearch = useDebouncedValue(searchText);
  useEffect(() => {
    const value = debouncedSearch.trim();
    if (value === search) return;
    // Busca nova volta para a página 1
    setParams(value ? { busca: value } : {}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reagir só à busca digitada
  }, [debouncedSearch]);

  function goToPage(next: number) {
    setParams((current) => {
      const updated = new URLSearchParams(current);
      updated.set('pagina', String(next));
      return updated;
    });
  }

  const customers = useAdminCustomers({ search: search || undefined, page });

  return (
    <>
      {customers.data && (
        <p className="mb-3 text-sm text-stone-600">
          {customers.data.total} cliente(s) {search ? 'encontrado(s)' : 'cadastrado(s)'} no site
        </p>
      )}
      <SearchField
        label="Buscar clientes"
        placeholder="Buscar por nome ou e-mail"
        className="sm:max-w-md"
        value={searchText}
        onChange={(event) => setSearchText(event.target.value)}
      />

      <p className="mt-3 text-xs text-stone-500">
        Por privacidade, o CPF aparece mascarado e os endereços completos não são exibidos.
      </p>

      <div className="mt-6">
        {customers.isPending ? (
          <PageSpinner />
        ) : customers.isError ? (
          <Alert>Não foi possível carregar os clientes. Tente novamente.</Alert>
        ) : customers.data.items.length === 0 ? (
          <p className="rounded-2xl border border-brand-100 bg-white px-4 py-10 text-center text-stone-600">
            {search ? 'Nenhum cliente encontrado.' : 'Nenhum cliente cadastrado ainda.'}
          </p>
        ) : (
          <>
            <CustomersTable customers={customers.data.items} faded={customers.isPlaceholderData} />
            <Pagination
              page={customers.data.page}
              totalPages={customers.data.totalPages}
              onChange={goToPage}
            />
          </>
        )}
      </div>
    </>
  );
}

/**
 * No computador vira uma tabela; no celular, cada linha vira um cartão
 * (o cabeçalho some e cada célula mostra o próprio rótulo).
 */
function CustomersTable({ customers, faded }: { customers: AdminCustomer[]; faded: boolean }) {
  const columns = ['Cliente', 'Telefone', 'CPF', 'Cidade', 'Cliente desde', ''];

  return (
    <div
      className={`overflow-hidden rounded-2xl border border-brand-100 bg-white transition-opacity ${faded ? 'opacity-60' : ''}`}
    >
      <table className="w-full text-left text-sm">
        <thead className="hidden bg-brand-50 text-xs font-semibold tracking-wide text-stone-600 uppercase md:table-header-group">
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className="px-4 py-3">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {customers.map((customer) => (
            <tr key={customer.id} className="block p-4 md:table-row md:p-0">
              <td className="block md:table-cell md:px-4 md:py-3">
                <p className="font-semibold text-stone-900">{customer.name}</p>
                <p className="break-all text-stone-500">{customer.email}</p>
              </td>
              <Cell label="Telefone">{customer.phone ? formatPhone(customer.phone) : '—'}</Cell>
              <Cell label="CPF">
                <span className="font-mono text-xs">{customer.cpfMasked ?? '—'}</span>
              </Cell>
              <Cell label="Cidade">{customer.city ?? '—'}</Cell>
              <Cell label="Cliente desde">{dateFormat.format(new Date(customer.createdAt))}</Cell>
              <td className="mt-2 block md:mt-0 md:table-cell md:px-4 md:py-3">
                <Link
                  to={`/admin/clientes/historico/site/${customer.id}`}
                  className="text-sm font-semibold whitespace-nowrap text-brand-700 hover:underline"
                >
                  Ver compras
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Cell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <td className="mt-1 flex gap-2 text-stone-700 md:mt-0 md:table-cell md:px-4 md:py-3">
      <span className="w-28 shrink-0 text-stone-500 md:hidden">{label}</span>
      <span>{children}</span>
    </td>
  );
}

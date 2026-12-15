import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  type AdminOrderSummary,
  type OrderStatus,
} from '@loja/shared';
import { Alert } from '../../../components/ui/Alert';
import { PageTitle } from '../../../components/ui/PageTitle';
import { Pagination } from '../../../components/ui/Pagination';
import { SearchField } from '../../../components/ui/SearchField';
import { SelectField } from '../../../components/ui/SelectField';
import { PageSpinner } from '../../../components/ui/Spinner';
import { ArrowRightIcon } from '../../../components/ui/icons';
import { formatMoney } from '../../../lib/money';
import { useDebouncedValue } from '../../../lib/use-debounced-value';
import { OrderStatusBadge } from '../../orders/components/OrderStatusBadge';
import { ShippingPendingBadge } from '../../orders/components/ShippingPendingBadge';
import { AdminHeader } from '../AdminLayout';
import { useAdminOrders } from '../use-admin';

/** Filtro extra no mesmo campo: pedidos com motoboy esperando o valor do frete */
const SHIPPING_PENDING = 'frete-a-definir';

const STATUS_OPTIONS = [
  ...ORDER_STATUSES.map((value) => ({ value, label: ORDER_STATUS_LABELS[value] })),
  { value: SHIPPING_PENDING, label: 'Frete a definir (motoboy)' },
];

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

const isOrderStatus = (value: string | null): value is OrderStatus =>
  ORDER_STATUSES.includes(value as OrderStatus);

/** Todos os pedidos da loja. Só leitura: mudar a situação chega na etapa de pedidos. */
export function OrdersPage() {
  // Os filtros moram na URL (?busca=maria&situacao=PAID&pagina=2)
  const [params, setParams] = useSearchParams();
  const search = params.get('busca') ?? '';
  const statusParam = params.get('situacao');
  const status = isOrderStatus(statusParam) ? statusParam : undefined;
  const shippingPending = statusParam === SHIPPING_PENDING;
  const page = Number(params.get('pagina')) || 1;

  /** Muda um filtro e volta para a página 1 (exceto quando é a própria página que muda). */
  function setFilter(key: string, value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(key, value);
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

  const orders = useAdminOrders({
    search: search || undefined,
    status,
    shippingPending: shippingPending || undefined,
    page,
  });
  const hasFilters = Boolean(search || status || shippingPending);

  return (
    <>
      <PageTitle title="Pedidos · Painel admin" />
      <AdminHeader
        title="Pedidos"
        description={
          orders.data
            ? `${orders.data.total} pedido(s) ${hasFilters ? 'encontrado(s)' : 'no total'}`
            : undefined
        }
      />

      <div className="grid gap-3 sm:grid-cols-[2fr_1fr] sm:items-end">
        <SearchField
          label="Buscar pedidos"
          placeholder="Número do pedido, nome ou e-mail"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
        />
        <SelectField
          label="Situação"
          placeholder="Todas"
          options={STATUS_OPTIONS}
          value={shippingPending ? SHIPPING_PENDING : (status ?? '')}
          onChange={(event) => setFilter('situacao', event.target.value)}
        />
      </div>

      <div className="mt-6">
        {orders.isPending ? (
          <PageSpinner />
        ) : orders.isError ? (
          <Alert>Não foi possível carregar os pedidos. Tente novamente.</Alert>
        ) : orders.data.items.length === 0 ? (
          <p className="rounded-2xl border border-brand-100 bg-white px-4 py-10 text-center text-stone-600">
            {hasFilters ? 'Nenhum pedido encontrado com esses filtros.' : 'Nenhum pedido ainda.'}
          </p>
        ) : (
          <>
            <ul
              className={`flex flex-col gap-3 transition-opacity ${orders.isPlaceholderData ? 'opacity-60' : ''}`}
            >
              {orders.data.items.map((order) => (
                <OrderRow key={order.id} order={order} />
              ))}
            </ul>
            <Pagination
              page={orders.data.page}
              totalPages={orders.data.totalPages}
              onChange={(next) => setFilter('pagina', String(next))}
            />
          </>
        )}
      </div>
    </>
  );
}

function OrderRow({ order }: { order: AdminOrderSummary }) {
  return (
    <li>
      <Link
        to={`/admin/pedidos/${order.number}`}
        className="flex items-center gap-4 rounded-2xl border border-brand-100 bg-white p-4 hover:border-brand-300"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="font-bold text-stone-900">#{order.number}</p>
            <OrderStatusBadge status={order.status} />
            <ShippingPendingBadge order={order} />
            <p className="text-sm text-stone-500">{dateFormat.format(new Date(order.createdAt))}</p>
          </div>
          <p className="mt-1 truncate text-sm text-stone-700">
            {order.customerName} <span className="text-stone-500">· {order.customerEmail}</span>
          </p>
        </div>
        <div className="text-right">
          <p className="font-bold text-stone-900">{formatMoney(order.totalCents)}</p>
          <p className="text-xs text-stone-500">
            {order.itemCount} {order.itemCount === 1 ? 'item' : 'itens'}
          </p>
        </div>
        <ArrowRightIcon className="size-5 shrink-0 text-stone-400" />
      </Link>
    </li>
  );
}

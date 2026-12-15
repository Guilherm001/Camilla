import { Link, useSearchParams } from 'react-router';
import { Alert } from '../../components/ui/Alert';
import { ButtonLink } from '../../components/ui/Button';
import { PageTitle } from '../../components/ui/PageTitle';
import { Pagination } from '../../components/ui/Pagination';
import { PageSpinner } from '../../components/ui/Spinner';
import { ArrowRightIcon, BagIcon } from '../../components/ui/icons';
import { formatMoney } from '../../lib/money';
import { Section } from '../account/AccountLayout';
import { OrderStatusBadge } from './components/OrderStatusBadge';
import { ShippingPendingBadge } from './components/ShippingPendingBadge';
import { useMyOrders } from './use-orders';

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' });

/** /minha-conta/pedidos */
export function MyOrdersPage() {
  const [params, setParams] = useSearchParams();
  const page = Number(params.get('pagina')) || 1;
  const orders = useMyOrders({ page });

  if (orders.isPending) return <PageSpinner />;
  if (orders.isError)
    return <Alert>Não foi possível carregar seus pedidos. Tente novamente.</Alert>;

  const { items, totalPages } = orders.data;

  return (
    <Section title="Meus pedidos">
      <PageTitle title="Meus pedidos" />

      {items.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl bg-brand-50 px-4 py-8 text-center">
          <BagIcon className="size-8 text-brand-500" />
          <p className="mt-3 text-sm text-stone-600">Você ainda não fez nenhum pedido.</p>
          <ButtonLink to="/produtos" className="mt-4">
            Ver produtos
          </ButtonLink>
        </div>
      ) : (
        <ul
          className={`flex flex-col gap-3 transition-opacity ${orders.isPlaceholderData ? 'opacity-60' : ''}`}
        >
          {items.map((order) => (
            <li key={order.id}>
              <Link
                to={`/minha-conta/pedidos/${order.number}`}
                className="flex items-center gap-3 rounded-xl border border-stone-200 p-3 hover:border-brand-300 hover:bg-brand-50/50"
              >
                <div className="size-14 shrink-0 overflow-hidden rounded-lg bg-brand-50">
                  {order.imageUrl && (
                    <img src={order.imageUrl} alt="" className="size-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="font-bold text-stone-900">Pedido #{order.number}</p>
                    <OrderStatusBadge status={order.status} />
                    <ShippingPendingBadge order={order} />
                  </div>
                  <p className="mt-0.5 text-sm text-stone-600">
                    {dateFormat.format(new Date(order.createdAt))} · {order.itemCount}{' '}
                    {order.itemCount === 1 ? 'item' : 'itens'} · {formatMoney(order.totalCents)}
                  </p>
                </div>
                <ArrowRightIcon className="size-5 shrink-0 text-stone-400" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Pagination
        page={page}
        totalPages={totalPages}
        onChange={(next) => setParams({ pagina: String(next) })}
      />
    </Section>
  );
}

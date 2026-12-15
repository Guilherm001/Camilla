import { Link, useParams } from 'react-router';
import { Alert } from '../../components/ui/Alert';
import { PageTitle } from '../../components/ui/PageTitle';
import { PageSpinner } from '../../components/ui/Spinner';
import { ArrowLeftIcon } from '../../components/ui/icons';
import { ApiRequestError } from '../../api/client';
import { OrderDetailView, orderDateFormat } from './components/OrderDetailView';
import { ShippingPendingNotice } from './components/ShippingPendingNotice';
import { OrderStatusBadge } from './components/OrderStatusBadge';
import { OrderProgress } from './components/OrderProgress';
import { OrderTimeline } from './components/OrderTimeline';
import { TrackingCard } from './components/TrackingCard';
import { useMyOrder } from './use-orders';

/** /minha-conta/pedidos/:number */
export function MyOrderPage() {
  const number = Number(useParams().number);
  const order = useMyOrder(number);

  const backLink = (
    <Link
      to="/minha-conta/pedidos"
      className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"
    >
      <ArrowLeftIcon className="size-4" /> Meus pedidos
    </Link>
  );

  // Número inválido não chega a consultar a API (a consulta fica desligada)
  const notFound =
    !Number.isSafeInteger(number) ||
    number < 1 ||
    (order.error instanceof ApiRequestError && order.error.status === 404);

  if (notFound) {
    return (
      <div className="flex flex-col gap-4">
        {backLink}
        <Alert>Pedido não encontrado.</Alert>
      </div>
    );
  }
  if (order.isPending) return <PageSpinner />;
  if (order.isError) {
    return <Alert>Não foi possível carregar o pedido. Tente novamente.</Alert>;
  }

  const data = order.data;
  return (
    <div className="flex flex-col gap-4">
      <PageTitle title={`Pedido #${data.number}`} />
      {backLink}
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-bold text-stone-900">Pedido #{data.number}</h2>
          <OrderStatusBadge status={data.status} />
        </div>
        <p className="mt-1 text-sm text-stone-600">
          Feito em {orderDateFormat.format(new Date(data.createdAt))}
        </p>
      </div>
      <ShippingPendingNotice order={data} />
      <OrderProgress order={data} />
      <TrackingCard order={data} />
      <OrderDetailView order={data} />
      {/* Mudanças de situação e observações da loja; some enquanto não houver nenhuma */}
      {data.events.length > 0 && <OrderTimeline order={data} />}
    </div>
  );
}

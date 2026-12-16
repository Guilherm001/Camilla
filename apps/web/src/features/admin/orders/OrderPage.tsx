import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { ApiRequestError } from '../../../api/client';
import { Alert } from '../../../components/ui/Alert';
import { PageTitle } from '../../../components/ui/PageTitle';
import { PageSpinner } from '../../../components/ui/Spinner';
import { ButtonLink } from '../../../components/ui/Button';
import { ArrowLeftIcon, ReceiptIcon } from '../../../components/ui/icons';
import { formatPhone } from '../../../lib/format';
import { OrderDetailView, orderDateFormat } from '../../orders/components/OrderDetailView';
import { OrderStatusBadge } from '../../orders/components/OrderStatusBadge';
import { OrderTimeline } from '../../orders/components/OrderTimeline';
import { TrackingCard } from '../../orders/components/TrackingCard';
import { useAdminOrder } from '../use-admin';
import { OrderStatusActions } from './OrderStatusActions';
import { SetShippingCard } from './SetShippingCard';
import { CustomerWhatsAppCard } from './CustomerWhatsAppCard';
import { isWaitingShipping } from '../../orders/components/ShippingPendingBadge';

/** /admin/pedidos/:number — detalhe de um pedido, com os botões para mudar a situação. */
export function OrderPage() {
  const number = Number(useParams().number);
  const order = useAdminOrder(number);

  const backLink = (
    <Link
      to="/admin/pedidos"
      className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"
    >
      <ArrowLeftIcon className="size-4" /> Todos os pedidos
    </Link>
  );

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
  if (order.isError) return <Alert>Não foi possível carregar o pedido. Tente novamente.</Alert>;

  const data = order.data;
  const { customer } = data;

  return (
    <div className="flex flex-col gap-4">
      <PageTitle title={`Pedido #${data.number} · Painel admin`} />
      {backLink}

      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-bold text-stone-900">Pedido #{data.number}</h2>
          <OrderStatusBadge status={data.status} />
        </div>
        <p className="mt-1 text-sm text-stone-600">
          Feito em {orderDateFormat.format(new Date(data.createdAt))}
        </p>
        <ButtonLink
          to={`/admin/comprovante/pedido/${data.number}`}
          variant="secondary"
          className="mt-3"
        >
          <ReceiptIcon className="size-5" /> Comprovante
        </ButtonLink>
      </div>

      {isWaitingShipping(data) && <SetShippingCard order={data} />}
      <OrderStatusActions order={data} />
      {/* key: ao mudar a situação, a mensagem sugerida acompanha */}
      <CustomerWhatsAppCard
        key={`${data.status}-${data.shippingPending}-${data.trackingCode ?? ''}`}
        order={data}
      />
      <TrackingCard order={data} />
      <OrderTimeline order={data} />

      <section className="rounded-2xl border border-brand-100 bg-white p-5">
        <h2 className="mb-3 font-bold text-stone-900">Cliente</h2>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <Info label="Nome">{customer.name}</Info>
          <Info label="E-mail">
            <span className="break-all">{customer.email}</span>
          </Info>
          <Info label="Telefone">{customer.phone ? formatPhone(customer.phone) : '—'}</Info>
          <Info label="CPF">
            {customer.cpfMasked ? (
              <span className="font-mono text-xs">{customer.cpfMasked}</span>
            ) : (
              'Não informado'
            )}
          </Info>
        </dl>
        <p className="mt-3 text-xs text-stone-500">
          Dados copiados no momento da compra. Por privacidade, o CPF aparece mascarado.
        </p>
      </section>

      <OrderDetailView order={data} />
    </div>
  );
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-stone-500">{label}</dt>
      <dd className="font-semibold text-stone-900">{children}</dd>
    </div>
  );
}

import { useParams } from 'react-router';
import { Alert } from '../../components/ui/Alert';
import { ButtonLink } from '../../components/ui/Button';
import { PageTitle } from '../../components/ui/PageTitle';
import { PageSpinner } from '../../components/ui/Spinner';
import { OrderDetailView } from '../orders/components/OrderDetailView';
import { ShippingPendingNotice } from '../orders/components/ShippingPendingNotice';
import { useMyOrder } from '../orders/use-orders';

/** /pedido-confirmado/:number — aparece logo depois de finalizar a compra. */
export function OrderConfirmedPage() {
  const number = Number(useParams().number);
  const order = useMyOrder(number);

  if (order.isPending && order.fetchStatus !== 'idle') return <PageSpinner />;
  if (!order.data) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10">
        <Alert>Pedido não encontrado.</Alert>
      </div>
    );
  }

  const data = order.data;
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-10">
      <PageTitle title="Pedido confirmado" />

      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <p className="text-4xl" aria-hidden>
          🎉
        </p>
        <h1 className="mt-2 text-2xl font-bold text-stone-900">Pedido confirmado!</h1>
        <p className="mt-1 text-stone-700">
          Obrigada pela compra, {data.customer.name.split(' ')[0]}. O número do seu pedido é{' '}
          <strong>#{data.number}</strong>.
        </p>
        <p className="mt-3 text-sm text-stone-600">
          Ele está <strong>aguardando pagamento</strong>. Você pode acompanhar a situação em “Meus
          pedidos”.
        </p>
      </div>

      <div className="mt-6 empty:hidden">
        <ShippingPendingNotice order={data} />
      </div>

      <div className="mt-6">
        <OrderDetailView order={data} />
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <ButtonLink to="/minha-conta/pedidos" variant="secondary">
          Ver meus pedidos
        </ButtonLink>
        <ButtonLink to="/produtos">Continuar comprando</ButtonLink>
      </div>
    </div>
  );
}

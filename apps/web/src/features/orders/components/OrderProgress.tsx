import type { OrderDetail } from '@loja/shared';
import { CheckIcon } from '../../../components/ui/icons';
import { ORDER_STATUS_HINTS, deliveryForecast, orderProgress } from '../order-progress';

const stepDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const fullDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short' });

/**
 * Onde o pedido está agora, para a cliente: uma frase curta, a barra com as
 * etapas (Pedido feito → Pago → Em preparação → Enviado → Entregue) e, a
 * caminho, a previsão de entrega.
 */
export function OrderProgress({ order }: { order: OrderDetail }) {
  const steps = orderProgress(order);
  const forecast = deliveryForecast(order);

  if (!steps) {
    return (
      <section className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
        <p className="font-semibold">{ORDER_STATUS_HINTS.CANCELED}</p>
        {order.canceledAt && (
          <p className="mt-1">Cancelado em {fullDate.format(new Date(order.canceledAt))}.</p>
        )}
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-brand-100 bg-white p-5">
      <p className="font-semibold text-stone-900">{ORDER_STATUS_HINTS[order.status]}</p>
      {forecast && (
        <p className="mt-1 text-sm text-stone-600">
          Previsão de entrega: <span className="font-semibold text-stone-900">{forecast}</span>
        </p>
      )}

      {/* No celular as etapas ficam uma embaixo da outra; na tela maior, lado a lado */}
      <ol className="mt-5 flex flex-col gap-3 sm:flex-row sm:gap-0">
        {steps.map((step, index) => {
          const reached = step.state !== 'todo';
          return (
            <li
              key={step.label}
              className="flex items-center gap-3 sm:flex-1 sm:flex-col sm:items-center sm:gap-2 sm:text-center"
              aria-current={step.state === 'current' ? 'step' : undefined}
            >
              <div className="relative flex w-full max-w-fit items-center sm:max-w-none sm:justify-center">
                {/* A linha que liga uma etapa à anterior (só na tela maior) */}
                {index > 0 && (
                  <span
                    aria-hidden="true"
                    className={`absolute right-1/2 hidden h-0.5 w-full sm:block ${
                      reached ? 'bg-brand-400' : 'bg-stone-200'
                    }`}
                  />
                )}
                <span
                  aria-hidden="true"
                  className={`relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    step.state === 'current'
                      ? 'bg-brand-600 text-white ring-4 ring-brand-100'
                      : step.state === 'done'
                        ? 'bg-brand-400 text-white'
                        : 'bg-stone-200 text-stone-500'
                  }`}
                >
                  {step.state === 'done' ? (
                    <CheckIcon className="size-4" strokeWidth={3} />
                  ) : (
                    index + 1
                  )}
                </span>
              </div>
              <div className="text-sm">
                <p className={reached ? 'font-semibold text-stone-900' : 'text-stone-500'}>
                  {step.label}
                  <span className="sr-only">
                    {step.state === 'done'
                      ? ' (concluído)'
                      : step.state === 'current'
                        ? ' (etapa atual)'
                        : ' (ainda não)'}
                  </span>
                </p>
                {step.date && (
                  <p className="text-xs text-stone-500">
                    <time dateTime={step.date}>{stepDate.format(new Date(step.date))}</time>
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

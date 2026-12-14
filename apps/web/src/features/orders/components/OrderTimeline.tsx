import { ORDER_STATUS_LABELS, type OrderDetail } from '@loja/shared';
import { orderDateFormat } from './OrderDetailView';

/**
 * Histórico do pedido: cada mudança de situação, da mais antiga para a mais
 * recente, com a observação (se houver) e o código de rastreio depois do envio.
 */
export function OrderTimeline({ order }: { order: OrderDetail }) {
  return (
    <section className="rounded-2xl border border-brand-100 bg-white p-5">
      <h2 className="mb-3 font-bold text-stone-900">Andamento</h2>

      {order.trackingCode && (
        <p className="mb-4 rounded-xl bg-brand-50 px-4 py-3 text-sm text-stone-700">
          Código de rastreio:{' '}
          <span className="font-mono font-semibold break-all text-stone-900 select-all">
            {order.trackingCode}
          </span>
        </p>
      )}

      {order.events.length === 0 ? (
        <p className="text-sm text-stone-500">Nenhuma mudança registrada ainda.</p>
      ) : (
        <ol className="flex flex-col">
          {order.events.map((event, index) => {
            const isLast = index === order.events.length - 1;
            return (
              <li key={event.id} className="relative flex gap-3 pb-4 last:pb-0">
                {/* A bolinha e a linha que liga um evento ao próximo */}
                <div className="flex flex-col items-center" aria-hidden="true">
                  <span
                    className={`mt-1.5 size-2.5 shrink-0 rounded-full ${
                      isLast ? 'bg-brand-600 ring-4 ring-brand-100' : 'bg-brand-300'
                    }`}
                  />
                  {!isLast && <span className="mt-1 w-px flex-1 bg-brand-200" />}
                </div>
                <div className="min-w-0 text-sm">
                  <p className="font-semibold text-stone-900">
                    {ORDER_STATUS_LABELS[event.status]}
                  </p>
                  <p className="text-xs text-stone-500">
                    <time dateTime={event.createdAt}>
                      {orderDateFormat.format(new Date(event.createdAt))}
                    </time>
                  </p>
                  {event.note && (
                    <p className="mt-1 break-words whitespace-pre-line text-stone-700">
                      {event.note}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

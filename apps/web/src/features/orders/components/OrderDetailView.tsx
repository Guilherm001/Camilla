import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { OrderDetail } from '@loja/shared';
import { ImageIcon } from '../../../components/ui/icons';
import { formatCep } from '../../../lib/format';
import { formatMoney } from '../../../lib/money';
import { formatDays } from '../../shipping/shipping-rules';

export const orderDateFormat = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'long',
  timeStyle: 'short',
});

/**
 * O pedido como foi no momento da compra: itens, endereço e valores.
 * Usado na página "Pedido confirmado" e no detalhe de "Meus pedidos".
 */
export function OrderDetailView({ order }: { order: OrderDetail }) {
  const address = order.shippingAddress;
  const days = formatDays(order.shippingDays);

  return (
    <div className="flex flex-col gap-4">
      <Card title="Itens">
        <ul className="-my-3 divide-y divide-brand-100">
          {order.items.map((item) => (
            <li key={item.id} className="flex gap-3 py-3">
              <div className="size-16 shrink-0 overflow-hidden rounded-lg bg-brand-50">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt="" className="size-full object-cover" />
                ) : (
                  <div className="flex size-full items-center justify-center">
                    <ImageIcon className="size-6 text-brand-200" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                {item.productSlug ? (
                  <Link
                    to={`/produto/${item.productSlug}`}
                    className="font-semibold text-stone-900 hover:text-brand-700"
                  >
                    {item.productName}
                  </Link>
                ) : (
                  <p className="font-semibold text-stone-900">{item.productName}</p>
                )}
                {item.variantLabel && <p className="text-sm text-stone-500">{item.variantLabel}</p>}
                <p className="text-sm text-stone-600">
                  {item.quantity} × {formatMoney(item.unitPriceCents)}
                </p>
              </div>
              <p className="font-semibold text-stone-900">{formatMoney(item.totalCents)}</p>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card title="Entrega">
          <address className="text-sm text-stone-700 not-italic">
            {order.customer.name}
            <br />
            {address.street}, {address.number}
            {address.complement && ` — ${address.complement}`}
            <br />
            {address.district}, {address.city} - {address.state}
            <br />
            CEP {formatCep(address.cep)}
          </address>
          {order.shippingService && (
            <p className="mt-3 border-t border-brand-100 pt-3 text-sm text-stone-700">
              <span className="font-semibold text-stone-900">{order.shippingService}</span>
              {days && <> · prazo de {days} após o pagamento</>}
            </p>
          )}
        </Card>

        <Card title="Valores">
          <dl className="flex flex-col gap-1.5 text-sm">
            <Row label="Subtotal">{formatMoney(order.subtotalCents)}</Row>
            {order.discountCents > 0 && (
              <Row label={`Cupom ${order.couponCode ?? ''}`.trim()}>
                <span className="text-emerald-700">− {formatMoney(order.discountCents)}</span>
              </Row>
            )}
            <Row label="Frete">
              {order.shippingPending ? (
                <span className="text-stone-500">A combinar</span>
              ) : order.shippingCents === 0 ? (
                <span className="text-emerald-700">Grátis</span>
              ) : (
                formatMoney(order.shippingCents)
              )}
            </Row>
            <div className="mt-1 flex justify-between gap-4 border-t border-brand-100 pt-2">
              <dt className="font-bold text-stone-900">
                Total
                {order.shippingPending && (
                  <span className="font-normal text-stone-500"> (sem frete)</span>
                )}
              </dt>
              <dd className="font-bold text-stone-900">{formatMoney(order.totalCents)}</dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-brand-100 bg-white p-5">
      <h2 className="mb-3 font-bold text-stone-900">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-stone-600">{label}</dt>
      <dd className="font-semibold text-stone-900">{children}</dd>
    </div>
  );
}

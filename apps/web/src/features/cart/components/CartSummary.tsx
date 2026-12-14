import type { ReactNode } from 'react';
import type { CartQuote } from '@loja/shared';
import { formatMoney } from '../../../lib/money';

/** Resumo de valores: subtotal, frete (com quanto falta para ser grátis) e total. */
export function CartSummary({ cart, children }: { cart: CartQuote; children?: ReactNode }) {
  const missingForFree = cart.freeShippingFromCents - cart.subtotalCents;
  const progress = Math.min(100, (cart.subtotalCents / cart.freeShippingFromCents) * 100);

  return (
    <section
      aria-labelledby="titulo-resumo"
      className="rounded-2xl border border-brand-100 bg-white p-5 sm:p-6"
    >
      <h2 id="titulo-resumo" className="text-lg font-bold text-stone-900">
        Resumo
      </h2>

      <dl className="mt-4 flex flex-col gap-2 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-stone-600">
            Subtotal ({cart.itemCount} {cart.itemCount === 1 ? 'item' : 'itens'})
          </dt>
          <dd className="font-semibold text-stone-900">{formatMoney(cart.subtotalCents)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-stone-600">Frete</dt>
          <dd className="font-semibold text-stone-900">
            {cart.subtotalCents === 0 ? (
              '—'
            ) : cart.shippingCents === 0 ? (
              <span className="text-emerald-700">Grátis</span>
            ) : (
              formatMoney(cart.shippingCents)
            )}
          </dd>
        </div>
      </dl>

      {cart.subtotalCents > 0 && missingForFree > 0 && (
        <div className="mt-3">
          <p className="text-xs text-stone-600">
            Faltam <strong>{formatMoney(missingForFree)}</strong> para o frete grátis.
          </p>
          <div
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-brand-50"
            role="progressbar"
            aria-label="Progresso para o frete grátis"
            aria-valuenow={Math.round(progress)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full rounded-full bg-brand-500" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-brand-100 pt-4">
        <span className="font-bold text-stone-900">Total</span>
        <span className="text-2xl font-bold text-stone-900">{formatMoney(cart.totalCents)}</span>
      </div>

      {children && <div className="mt-5 flex flex-col gap-3">{children}</div>}
    </section>
  );
}

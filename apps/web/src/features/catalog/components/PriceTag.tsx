import { formatMoney } from '../../../lib/money';

type PriceTagProps = {
  priceCents: number;
  promoPriceCents: number | null;
  size?: 'md' | 'lg';
};

/** Preço do produto. Em promoção: preço antigo riscado + preço novo em destaque. */
export function PriceTag({ priceCents, promoPriceCents, size = 'md' }: PriceTagProps) {
  const big = size === 'lg';
  if (promoPriceCents === null) {
    return (
      <p className={`font-bold text-stone-900 ${big ? 'text-3xl' : ''}`}>
        {formatMoney(priceCents)}
      </p>
    );
  }
  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      {/* Leitores de tela leem "De R$ 69,90 por R$ 54,90" em vez de dois números soltos */}
      <span className={`text-stone-400 line-through ${big ? 'text-base' : 'text-xs'}`}>
        <span className="sr-only">De </span>
        {formatMoney(priceCents)}
      </span>
      <span className={`font-bold text-brand-700 ${big ? 'text-3xl' : ''}`}>
        <span className="sr-only">por </span>
        {formatMoney(promoPriceCents)}
      </span>
    </p>
  );
}

/** "-20%" */
export function discountPercent(priceCents: number, promoPriceCents: number | null) {
  if (promoPriceCents === null) return null;
  return Math.round((1 - promoPriceCents / priceCents) * 100);
}

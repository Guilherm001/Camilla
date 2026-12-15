import type { ShippingOption } from '@loja/shared';
import { formatDays, isFreeShipping, shippingName, shippingPrice } from './shipping-rules';

/** As opções de entrega como "botões de rádio" grandes (fáceis de tocar no celular). */
export function ShippingOptions({
  options,
  selectedId,
  onSelect,
  name = 'frete',
}: {
  options: ShippingOption[];
  selectedId?: string;
  onSelect: (id: string) => void;
  /** Nome do grupo de rádios (precisa ser único na página) */
  name?: string;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="sr-only">Escolha a forma de entrega</legend>
      {options.map((option) => {
        const checked = option.id === selectedId;
        const days = formatDays(option.days);
        return (
          <label
            key={option.id}
            className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${
              checked ? 'border-brand-500 bg-brand-50/60 ring-1 ring-brand-500' : 'border-stone-200'
            }`}
          >
            <input
              type="radio"
              name={name}
              className="size-5 shrink-0 accent-brand-600"
              checked={checked}
              onChange={() => onSelect(option.id)}
            />
            <span className="min-w-0 flex-1 text-sm">
              <span className="block font-semibold text-stone-900">{shippingName(option)}</span>
              <span className="block text-stone-600">
                {option.priceToBeAgreed
                  ? 'Valor e prazo combinados pela loja depois do pedido'
                  : days
                    ? `Entrega em ${days}`
                    : 'Prazo combinado com a loja'}
              </span>
            </span>
            <span
              className={`text-sm font-bold ${isFreeShipping(option) ? 'text-emerald-700' : 'text-stone-900'}`}
            >
              {shippingPrice(option)}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

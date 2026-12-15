import { useState, type FormEvent } from 'react';
import type { ShippingOption } from '@loja/shared';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Spinner } from '../../components/ui/Spinner';
import { TextField } from '../../components/ui/TextField';
import { formatCep } from '../../lib/format';
import type { CartItem } from '../cart/cart-rules';
import { ShippingOptions } from './ShippingOptions';
import { cleanCep, pickShippingOption } from './shipping-rules';
import { shippingChoice, useShippingChoice, useShippingQuote } from './use-shipping';

/** Os Correios mantêm a busca de CEP pelo endereço. */
const FIND_CEP_URL = 'https://buscacepinter.correios.com.br/app/endereco/index.php';

/**
 * "Calcular frete" da sacola: a pessoa digita o CEP e escolhe entre as opções.
 * Avisa a opção escolhida para o resumo (onChange) e lembra a escolha para o checkout.
 */
export function useShippingCalculator(items: CartItem[]) {
  const choice = useShippingChoice();
  const quote = useShippingQuote(choice.cep, items);
  const option: ShippingOption | undefined = quote.isPlaceholderData
    ? undefined
    : pickShippingOption(quote.data?.options, choice.optionId);
  return { choice, quote, option };
}

export function ShippingCalculator({
  calculator,
}: {
  calculator: ReturnType<typeof useShippingCalculator>;
}) {
  const { choice, quote, option } = calculator;
  const [cep, setCep] = useState(choice.cep ? formatCep(choice.cep) : '');
  const [cepError, setCepError] = useState<string>();
  // Sem CEP salvo, o formulário aparece aberto
  const [editing, setEditing] = useState(!choice.cep);

  function submit(event: FormEvent) {
    event.preventDefault();
    const digits = cleanCep(cep);
    if (!digits) {
      setCepError('Digite os 8 números do CEP');
      return;
    }
    shippingChoice.setCep(digits);
    setEditing(false);
  }

  return (
    <section aria-labelledby="titulo-frete" className="flex flex-col gap-3">
      <h3 id="titulo-frete" className="text-sm font-bold text-stone-900">
        Calcular frete
      </h3>

      {editing || !choice.cep ? (
        <form onSubmit={submit} className="flex flex-col gap-2" noValidate>
          <div className="flex items-start gap-2">
            <TextField
              label="CEP"
              className="flex-1"
              inputMode="numeric"
              autoComplete="postal-code"
              placeholder="00000-000"
              maxLength={9}
              value={cep}
              error={cepError}
              onChange={(e) => {
                setCep(formatCep(e.target.value));
                setCepError(undefined);
              }}
            />
            <Button type="submit" variant="secondary" className="mt-7 px-4">
              Calcular
            </Button>
          </div>
          <a
            href={FIND_CEP_URL}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-semibold text-brand-700 hover:underline"
          >
            Não sei meu CEP
          </a>
        </form>
      ) : (
        <p className="flex items-center justify-between gap-2 text-sm text-stone-700">
          <span>
            Entrega para o CEP <strong>{formatCep(choice.cep)}</strong>
          </span>
          <button
            type="button"
            className="py-1 text-sm font-semibold text-brand-700 hover:underline"
            onClick={() => setEditing(true)}
          >
            Alterar
          </button>
        </p>
      )}

      {choice.cep && !editing && (
        <div aria-live="polite">
          {quote.isFetching && !option ? (
            <p className="flex items-center gap-2 text-sm text-stone-600">
              <Spinner className="size-4" /> Calculando o frete…
            </p>
          ) : quote.isError ? (
            <Alert>{quote.error.message}</Alert>
          ) : (
            quote.data && (
              <ShippingOptions
                name="frete-sacola"
                options={quote.data.options}
                selectedId={option?.id}
                onSelect={(id) => shippingChoice.setOption(id)}
              />
            )
          )}
        </div>
      )}
    </section>
  );
}

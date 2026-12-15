import { useState, type FormEvent } from 'react';
import type { OrderDetail } from '@loja/shared';
import { ApiRequestError } from '../../../api/client';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { TextField } from '../../../components/ui/TextField';
import { formatMoney, parseMoney } from '../../../lib/money';
import { useSetOrderShipping } from '../use-admin';

/** Mesmo limite da API: R$ 1.000,00 */
const MAX_SHIPPING_CENTS = 100_000;

/**
 * Pedido com entrega por motoboy/Uber: a loja calcula a corrida e informa o
 * valor aqui. Depois disso, o total é atualizado e a cliente já pode pagar.
 */
export function SetShippingCard({ order }: { order: OrderDetail }) {
  const setShipping = useSetOrderShipping();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string>();

  function submit(event: FormEvent) {
    event.preventDefault();
    const cents = parseMoney(value);
    if (cents === null) {
      setError('Informe um valor válido, ex.: 12,50 (ou 0 para grátis)');
      return;
    }
    if (cents > MAX_SHIPPING_CENTS) {
      setError(`O valor máximo é ${formatMoney(MAX_SHIPPING_CENTS)}`);
      return;
    }
    setShipping.mutate({ number: order.number, shippingCents: cents });
  }

  const serverError = setShipping.error;
  const fieldError =
    serverError instanceof ApiRequestError ? serverError.fields?.shippingCents?.[0] : undefined;

  return (
    <section className="rounded-2xl border-2 border-orange-200 bg-orange-50 p-5">
      <h2 className="font-bold text-stone-900">Informar valor do frete</h2>
      <p className="mt-1 text-sm text-stone-700">
        A cliente escolheu <strong>motoboy / Uber</strong>. Calcule a corrida até o endereço abaixo
        e informe o valor: o total do pedido é atualizado e a cliente já pode pagar. Enquanto isso,
        o pedido não pode ser marcado como pago.
      </p>

      <form
        onSubmit={submit}
        noValidate
        className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start"
      >
        <TextField
          label="Valor do frete (R$)"
          className="sm:max-w-xs"
          inputMode="decimal"
          placeholder="12,50"
          value={value}
          error={error ?? fieldError}
          onChange={(e) => {
            setValue(e.target.value);
            setError(undefined);
            setShipping.reset();
          }}
        />
        <Button type="submit" className="sm:mt-7" isLoading={setShipping.isPending}>
          Salvar frete
        </Button>
      </form>

      {serverError && !fieldError && (
        <div className="mt-3">
          <Alert>{serverError.message}</Alert>
        </div>
      )}
    </section>
  );
}

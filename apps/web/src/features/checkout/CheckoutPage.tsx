import { useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Link, Navigate, useNavigate } from 'react-router';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { MAX_ADDRESSES, type Address, type CartQuote } from '@loja/shared';
import { Alert } from '../../components/ui/Alert';
import { Button, ButtonLink } from '../../components/ui/Button';
import { PageTitle } from '../../components/ui/PageTitle';
import { PageSpinner, Spinner } from '../../components/ui/Spinner';
import { TextField } from '../../components/ui/TextField';
import { ArrowLeftIcon, ImageIcon } from '../../components/ui/icons';
import { formatCep, formatCpf } from '../../lib/format';
import { formatMoney } from '../../lib/money';
import { AddressForm } from '../account/AddressForm';
import { useAddresses } from '../account/use-account';
import { useSession } from '../auth/use-session';
import { CartSummary } from '../cart/components/CartSummary';
import { cartActions, useCartItems, useCartQuote } from '../cart/use-cart';
import { checkCoupon } from '../../api/orders';
import { ApiRequestError } from '../../api/client';
import { useCreateOrder } from '../orders/use-orders';
import { CouponField } from './CouponField';
import { ShippingOptions } from '../shipping/ShippingOptions';
import { pickShippingOption } from '../shipping/shipping-rules';
import {
  shippingChoice,
  shippingKeys,
  useShippingChoice,
  useShippingQuote,
} from '../shipping/use-shipping';
import { checkCpf, describeCheckoutError, pickAddress } from './checkout-rules';

/**
 * /finalizar — só para quem está logado.
 * A pessoa escolhe o endereço, pode informar o CPF (opcional, se ainda não tem no perfil) e confirma.
 * Quem decide preço, frete e estoque é a API: aqui só mostramos e conferimos.
 */
export function CheckoutPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useSession();
  const items = useCartItems();
  const quote = useCartQuote();
  const addresses = useAddresses();
  const createOrder = useCreateOrder();

  // Endereço escolhido pela pessoa (sem escolha, vale o padrão)
  const [chosenAddressId, setChosenAddressId] = useState<string | null>(null);
  const [addingAddress, setAddingAddress] = useState(false);
  const [cpf, setCpf] = useState('');
  const [cpfError, setCpfError] = useState<string>();
  const [error, setError] = useState<string>();
  // Depois de comprar, a sacola é esvaziada: isso não pode mandar a pessoa para /sacola
  const [placed, setPlaced] = useState(false);

  // Cupom: conferido na API sempre que a sacola muda (o desconto depende do valor)
  const [couponCode, setCouponCode] = useState<string | null>(null);
  const couponQuery = useQuery({
    queryKey: ['coupon', couponCode, items],
    queryFn: () => checkCoupon({ code: couponCode!, items }),
    enabled: couponCode !== null && items.length > 0,
    retry: false,
    placeholderData: keepPreviousData,
  });
  const coupon = couponCode && !couponQuery.isPlaceholderData ? couponQuery.data : undefined;
  const couponError =
    couponQuery.error instanceof ApiRequestError
      ? (couponQuery.error.fields?.couponCode?.[0] ?? couponQuery.error.message)
      : couponQuery.error
        ? 'Não foi possível conferir o cupom. Tente novamente.'
        : undefined;

  // Frete: cotado para o CEP do endereço escolhido. Se a pessoa já escolheu uma
  // opção na sacola para este mesmo CEP, ela vem marcada.
  const address = addresses.data ? pickAddress(addresses.data, chosenAddressId) : undefined;
  const choice = useShippingChoice();
  const shippingQuote = useShippingQuote(address?.cep ?? null, items);
  const shippingOption = shippingQuote.isPlaceholderData
    ? undefined
    : pickShippingOption(
        shippingQuote.data?.options,
        choice.cep === address?.cep ? choice.optionId : null,
      );

  if (items.length === 0) {
    return placed ? <PageSpinner /> : <Navigate to="/sacola" replace />;
  }
  if (quote.isPending || addresses.isPending) return <PageSpinner />;
  if (quote.isError || addresses.isError) {
    return (
      <Shell>
        <Alert>Não foi possível carregar o checkout. Tente novamente em instantes.</Alert>
      </Shell>
    );
  }

  const cart = quote.data;
  const list = addresses.data;
  const needsCpf = !user?.cpf;
  const showAddressForm = addingAddress || list.length === 0;
  // Enquanto a sacola ou o frete estão sendo conferidos, ou se tem problema, não dá para
  // confirmar. (Se mesmo assim o total mudar no meio do caminho, a API recusa e mostramos o novo.)
  // Com cupom digitado, só confirma depois que ele foi aceito (ou removido)
  const couponReady = couponCode === null || coupon !== undefined;
  const cartReady =
    !cart.hasIssues && !quote.isPlaceholderData && shippingOption !== undefined && couponReady;
  const steps = { address: 1, shipping: 2, cpf: 3, items: needsCpf ? 4 : 3 };

  async function confirm() {
    setError(undefined);
    setCpfError(undefined);

    let cpfDigits: string | undefined;
    if (needsCpf) {
      const checked = checkCpf(cpf);
      if ('error' in checked) {
        setCpfError(checked.error);
        return;
      }
      cpfDigits = checked.cpf;
    }
    if (!address) {
      setError('Escolha o endereço de entrega.');
      return;
    }
    if (!shippingOption) {
      setError('Escolha a forma de entrega.');
      return;
    }

    try {
      const order = await createOrder.mutateAsync({
        items,
        addressId: address.id,
        cpf: cpfDigits,
        shippingOptionId: shippingOption.id,
        couponCode: coupon?.code,
        // O total que a pessoa está vendo: se a API calcular outro, ela recusa
        expectedTotalCents:
          cart.subtotalCents - (coupon?.discountCents ?? 0) + shippingOption.priceCents,
      });
      // Marca como "comprado" ANTES de esvaziar a sacola (flushSync aplica na hora)
      flushSync(() => setPlaced(true));
      cartActions.clear();
      navigate(`/pedido-confirmado/${order.number}`, { replace: true });
    } catch (err) {
      const view = describeCheckoutError(err);
      setCpfError(view.cpfError);
      setError(view.message);
      if (view.refreshAddresses) void addresses.refetch();
      if (view.refreshCoupon) void queryClient.invalidateQueries({ queryKey: ['coupon'] });
      if (view.refreshCart) {
        void queryClient.invalidateQueries({ queryKey: ['cart', 'quote'] });
        void queryClient.invalidateQueries({ queryKey: shippingKeys.all });
      }
    }
  }

  return (
    <Shell>
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="flex flex-col gap-4">
          {error && <Alert>{error}</Alert>}
          {cart.hasIssues && (
            <Alert variant="info">
              Alguns itens da sua sacola mudaram (preço ou estoque).{' '}
              <Link to="/sacola" className="font-semibold underline">
                Confira a sacola
              </Link>{' '}
              antes de finalizar.
            </Alert>
          )}

          <Step number={steps.address} title="Endereço de entrega">
            {showAddressForm ? (
              <AddressForm
                onDone={(saved) => {
                  setChosenAddressId(saved.id);
                  setAddingAddress(false);
                }}
                onCancel={() => (list.length === 0 ? navigate('/sacola') : setAddingAddress(false))}
              />
            ) : (
              <>
                <AddressOptions
                  addresses={list}
                  selectedId={address?.id}
                  onSelect={setChosenAddressId}
                />
                {list.length < MAX_ADDRESSES && (
                  <button
                    type="button"
                    className="mt-3 py-1 text-sm font-semibold text-brand-700 hover:underline"
                    onClick={() => setAddingAddress(true)}
                  >
                    + Entregar em outro endereço
                  </button>
                )}
              </>
            )}
          </Step>

          {address && !showAddressForm && (
            <Step number={steps.shipping} title="Forma de entrega">
              {shippingQuote.isError ? (
                <div className="flex flex-col items-start gap-3">
                  <Alert>{shippingQuote.error.message}</Alert>
                  <Button variant="secondary" onClick={() => void shippingQuote.refetch()}>
                    Tentar de novo
                  </Button>
                </div>
              ) : !shippingQuote.data || shippingQuote.isPlaceholderData ? (
                <p className="flex items-center gap-2 text-sm text-stone-600" aria-live="polite">
                  <Spinner className="size-4" /> Calculando o frete para o CEP{' '}
                  {formatCep(address.cep)}…
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  <ShippingOptions
                    name="frete-checkout"
                    options={shippingQuote.data.options}
                    selectedId={shippingOption?.id}
                    onSelect={(id) => shippingChoice.choose(address.cep, id)}
                  />
                  {shippingOption?.priceToBeAgreed && (
                    <Alert variant="info">
                      A loja vai calcular a corrida até o seu endereço e informar o valor do frete
                      em <strong>Meus pedidos</strong>. Você só paga depois disso, já com o frete
                      incluído.
                    </Alert>
                  )}
                </div>
              )}
            </Step>
          )}

          {needsCpf && (
            <Step number={steps.cpf} title="CPF (opcional)">
              <TextField
                label="CPF (opcional)"
                inputMode="numeric"
                placeholder="000.000.000-00"
                hint="Se preferir, deixe em branco. Se informar, fica salvo no seu perfil e o Mercado Pago não pede de novo na hora de pagar."
                value={cpf}
                error={cpfError}
                onChange={(event) => {
                  setCpf(formatCpf(event.target.value));
                  setCpfError(undefined);
                }}
              />
            </Step>
          )}

          <Step number={steps.items} title="Itens">
            <ItemsList cart={cart} />
          </Step>
        </div>

        <CartSummary
          cart={cart}
          shipping={shippingOption}
          shippingPlaceholder="Escolha o frete"
          coupon={coupon}
        >
          <CouponField
            code={couponCode}
            coupon={coupon}
            isChecking={couponCode !== null && couponQuery.isFetching}
            error={couponError}
            onApply={setCouponCode}
            onRemove={() => setCouponCode(null)}
          />
          <Button
            onClick={() => void confirm()}
            isLoading={createOrder.isPending}
            disabled={!cartReady || showAddressForm}
          >
            Confirmar pedido
          </Button>
          {showAddressForm && (
            <p className="text-center text-xs text-stone-500">
              Salve o endereço de entrega para continuar.
            </p>
          )}
          <p className="text-center text-xs text-stone-500">
            O pedido fica <strong>aguardando pagamento</strong>. O pagamento online (Pix e cartão)
            chega em breve.
          </p>
        </CartSummary>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:py-10">
      <PageTitle title="Finalizar compra" />
      <Link
        to="/sacola"
        className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"
      >
        <ArrowLeftIcon className="size-4" /> Voltar para a sacola
      </Link>
      <h1 className="mt-3 mb-6 text-2xl font-bold text-stone-900 sm:text-3xl">Finalizar compra</h1>
      {children}
    </div>
  );
}

function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-brand-100 bg-white p-5 sm:p-6">
      <h2 className="flex items-center gap-3 text-lg font-bold text-stone-900">
        <span className="flex size-7 items-center justify-center rounded-full bg-brand-600 text-sm text-white">
          {number}
        </span>
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Lista de endereços como "botões de rádio" grandes (fáceis de tocar no celular). */
function AddressOptions({
  addresses,
  selectedId,
  onSelect,
}: {
  addresses: Address[];
  selectedId?: string;
  onSelect: (id: string) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="sr-only">Escolha o endereço de entrega</legend>
      {addresses.map((address) => {
        const checked = address.id === selectedId;
        return (
          <label
            key={address.id}
            className={`flex cursor-pointer gap-3 rounded-xl border p-4 ${
              checked ? 'border-brand-500 bg-brand-50/60 ring-1 ring-brand-500' : 'border-stone-200'
            }`}
          >
            <input
              type="radio"
              name="endereco"
              className="mt-1 size-5 accent-brand-600"
              checked={checked}
              onChange={() => onSelect(address.id)}
            />
            <span className="text-sm text-stone-700">
              <span className="block font-bold text-stone-900">
                {address.label ?? 'Endereço'}
                {address.isDefault && (
                  <span className="ml-2 text-xs font-semibold text-brand-700">Padrão</span>
                )}
              </span>
              {address.street}, {address.number}
              {address.complement && ` — ${address.complement}`}
              <br />
              {address.district}, {address.city} - {address.state} · CEP {formatCep(address.cep)}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

/** Resumo compacto dos itens (para mudar quantidades, a pessoa volta à sacola). */
function ItemsList({ cart }: { cart: CartQuote }) {
  const available = cart.items.filter((line) => line.status !== 'unavailable');
  return (
    <>
      <ul className="-my-3 divide-y divide-brand-100">
        {available.map((line) => (
          <li key={line.variantId} className="flex items-center gap-3 py-3">
            <div className="size-14 shrink-0 overflow-hidden rounded-lg bg-brand-50">
              {line.image ? (
                <img src={line.image.url} alt="" className="size-full object-cover" />
              ) : (
                <div className="flex size-full items-center justify-center">
                  <ImageIcon className="size-6 text-brand-200" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-semibold text-stone-900">{line.productName}</p>
              <p className="text-stone-500">
                {line.variantLabel && `${line.variantLabel} · `}
                {line.quantity} {line.quantity === 1 ? 'unidade' : 'unidades'}
              </p>
            </div>
            <p className="text-sm font-semibold text-stone-900">{formatMoney(line.totalCents)}</p>
          </li>
        ))}
      </ul>
      <ButtonLink to="/sacola" variant="ghost" className="mt-4 -ml-3 px-3">
        Alterar itens
      </ButtonLink>
    </>
  );
}

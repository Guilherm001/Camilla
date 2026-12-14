import { useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Link, Navigate, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { cpfSchema, MAX_ADDRESSES, type Address, type CartQuote } from '@loja/shared';
import { ApiRequestError } from '../../api/client';
import { Alert } from '../../components/ui/Alert';
import { Button, ButtonLink } from '../../components/ui/Button';
import { PageTitle } from '../../components/ui/PageTitle';
import { PageSpinner } from '../../components/ui/Spinner';
import { TextField } from '../../components/ui/TextField';
import { ArrowLeftIcon, ImageIcon } from '../../components/ui/icons';
import { formatCep, formatCpf } from '../../lib/format';
import { formatMoney } from '../../lib/money';
import { AddressForm } from '../account/AddressForm';
import { useAddresses } from '../account/use-account';
import { useSession } from '../auth/use-session';
import { CartSummary } from '../cart/components/CartSummary';
import { cartActions, useCartItems, useCartQuote } from '../cart/use-cart';
import { useCreateOrder } from '../orders/use-orders';

/**
 * /finalizar — só para quem está logado.
 * A pessoa escolhe o endereço, informa o CPF (se ainda não tem no perfil) e confirma.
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
  const address =
    list.find((a) => a.id === chosenAddressId) ?? list.find((a) => a.isDefault) ?? list[0];
  const needsCpf = !user?.cpf;
  const showAddressForm = addingAddress || list.length === 0;
  // Enquanto uma sacola nova está sendo conferida, ou se tem problema, não dá para confirmar.
  // (Se mesmo assim o total mudar no meio do caminho, a API recusa e mostramos o novo.)
  const cartReady = !cart.hasIssues && !quote.isPlaceholderData;

  async function confirm() {
    setError(undefined);
    setCpfError(undefined);

    let cpfDigits: string | undefined;
    if (needsCpf) {
      const parsed = cpfSchema.safeParse(cpf);
      if (!parsed.success) {
        setCpfError(cpf.trim() ? 'CPF inválido' : 'Informe seu CPF para emitirmos a nota fiscal');
        return;
      }
      cpfDigits = parsed.data;
    }
    if (!address) {
      setError('Escolha o endereço de entrega.');
      return;
    }

    try {
      const order = await createOrder.mutateAsync({
        items,
        addressId: address.id,
        cpf: cpfDigits,
        // O total que a pessoa está vendo: se a API calcular outro, ela recusa
        expectedTotalCents: cart.totalCents,
      });
      // Marca como "comprado" ANTES de esvaziar a sacola (flushSync aplica na hora)
      flushSync(() => setPlaced(true));
      cartActions.clear();
      navigate(`/pedido-confirmado/${order.number}`, { replace: true });
    } catch (err) {
      if (!(err instanceof ApiRequestError)) {
        setError('Algo deu errado. Tente novamente.');
        return;
      }
      if (err.fields?.cpf) setCpfError(err.fields.cpf[0]);
      else if (err.fields?.addressId) {
        setError(err.fields.addressId[0]);
        void addresses.refetch();
      } else setError(err.message);

      // Preço ou estoque mudou: confere a sacola de novo para mostrar os valores atuais
      if (err.status === 409 && !err.fields) {
        void queryClient.invalidateQueries({ queryKey: ['cart', 'quote'] });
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

          <Step number={1} title="Endereço de entrega">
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

          {needsCpf && (
            <Step number={2} title="CPF">
              <TextField
                label="CPF"
                inputMode="numeric"
                placeholder="000.000.000-00"
                hint="Usado só para emitir a nota fiscal. Fica salvo no seu perfil."
                value={cpf}
                error={cpfError}
                onChange={(event) => {
                  setCpf(formatCpf(event.target.value));
                  setCpfError(undefined);
                }}
              />
            </Step>
          )}

          <Step number={needsCpf ? 3 : 2} title="Itens">
            <ItemsList cart={cart} />
          </Step>
        </div>

        <CartSummary cart={cart}>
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

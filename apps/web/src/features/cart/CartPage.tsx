import { Link } from 'react-router';
import type { CartQuoteItem } from '@loja/shared';
import { Alert } from '../../components/ui/Alert';
import { Button, ButtonLink } from '../../components/ui/Button';
import { PageTitle } from '../../components/ui/PageTitle';
import { PageSpinner } from '../../components/ui/Spinner';
import { BagIcon, ImageIcon, MinusIcon, PlusIcon, TrashIcon } from '../../components/ui/icons';
import { formatMoney } from '../../lib/money';
import { WhatsAppButton } from '../whatsapp/WhatsAppButton';
import { quoteMessage } from '../whatsapp/whatsapp';
import { ShippingCalculator, useShippingCalculator } from '../shipping/ShippingCalculator';
import { CartSummary } from './components/CartSummary';
import { cartActions, useAdjustedItems, useCartItems, useCartQuote } from './use-cart';

/** /sacola */
export function CartPage() {
  const items = useCartItems();
  const quote = useCartQuote();
  const adjusted = useAdjustedItems();
  const shipping = useShippingCalculator(items);

  if (items.length === 0) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 py-20 text-center">
        <PageTitle title="Sacola" />
        <span className="rounded-full bg-brand-50 p-5 text-brand-500">
          <BagIcon className="size-10" />
        </span>
        <h1 className="mt-6 text-2xl font-bold text-stone-900">Sua sacola está vazia</h1>
        <p className="mt-2 text-stone-600">Que tal dar uma olhada nas nossas peças?</p>
        <ButtonLink to="/produtos" className="mt-6">
          Ver produtos
        </ButtonLink>
      </div>
    );
  }

  if (quote.isPending) return <PageSpinner />;
  if (quote.isError) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-10">
        <Alert>Não foi possível carregar sua sacola. Tente novamente em instantes.</Alert>
      </div>
    );
  }

  const cart = quote.data;
  // A sacola local é a referência da ordem; a resposta da API traz preços e estoque.
  // (Logo depois de uma mudança, a resposta nova ainda pode estar a caminho.)
  const lines = items.map((item) => cart.items.find((line) => line.variantId === item.variantId));

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:py-10">
      <PageTitle title="Sacola" />
      <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">Sacola</h1>

      {(cart.hasIssues || Object.keys(adjusted).length > 0) && (
        <div className="mt-4">
          <Alert variant="info">
            Alguns itens mudaram desde que você os adicionou. Confira os avisos abaixo.
          </Alert>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <ul
          className={`flex flex-col divide-y divide-brand-100 rounded-2xl border border-brand-100 bg-white transition-opacity ${
            quote.isPlaceholderData ? 'opacity-60' : ''
          }`}
        >
          {lines.map((line, index) =>
            line ? (
              <CartRow
                key={line.variantId}
                line={line}
                availableWhenAdjusted={adjusted[line.variantId]}
              />
            ) : (
              <li key={index} className="h-28" />
            ),
          )}
        </ul>

        <CartSummary cart={cart} shipping={shipping.option}>
          <ShippingCalculator calculator={shipping} />
          <hr className="border-brand-100" />
          {cart.hasIssues ? (
            <>
              <Button disabled>Finalizar compra</Button>
              <p className="text-center text-xs text-stone-500">
                Remova os itens indisponíveis para continuar.
              </p>
            </>
          ) : (
            // Sem login, a guarda da rota manda para o login e depois volta para cá
            <ButtonLink to="/finalizar">Finalizar compra</ButtonLink>
          )}
          {cart.itemCount > 0 && (
            <WhatsAppButton
              message={quoteMessage(
                cart,
                shipping.option && shipping.choice.cep
                  ? { option: shipping.option, cep: shipping.choice.cep }
                  : undefined,
              )}
            >
              Enviar orçamento pelo WhatsApp
            </WhatsAppButton>
          )}
          <Link
            to="/produtos"
            className="text-center text-sm font-semibold text-brand-700 hover:underline"
          >
            Continuar comprando
          </Link>
        </CartSummary>
      </div>
    </div>
  );
}

function CartRow({
  line,
  availableWhenAdjusted,
}: {
  line: CartQuoteItem;
  /** Quanto havia em estoque quando a loja diminuiu a quantidade (se diminuiu). */
  availableWhenAdjusted?: number;
}) {
  const unavailable = line.status === 'unavailable';
  const available = line.status === 'reduced' ? line.maxQuantity : availableWhenAdjusted;
  const name = line.productName ?? 'Produto removido';

  return (
    <li className="flex gap-4 p-4">
      <div className="size-20 shrink-0 overflow-hidden rounded-xl bg-brand-50 sm:size-24">
        {line.image ? (
          <img
            src={line.image.url}
            alt=""
            className={`size-full object-cover ${unavailable ? 'opacity-50 grayscale' : ''}`}
          />
        ) : (
          <div className="flex size-full items-center justify-center">
            <ImageIcon className="size-8 text-brand-200" />
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {line.productSlug ? (
              <Link
                to={`/produto/${line.productSlug}`}
                className="font-semibold text-stone-900 hover:text-brand-700"
              >
                {name}
              </Link>
            ) : (
              <p className="font-semibold text-stone-900">{name}</p>
            )}
            {line.variantLabel && <p className="text-sm text-stone-500">{line.variantLabel}</p>}
          </div>
          <button
            type="button"
            onClick={() => cartActions.remove(line.variantId)}
            className="-mt-1 -mr-2 rounded-full p-2 text-stone-400 hover:bg-red-50 hover:text-red-700"
            aria-label={`Remover ${name} da sacola`}
            title="Remover"
          >
            <TrashIcon className="size-5" />
          </button>
        </div>

        {unavailable ? (
          <p className="text-sm font-semibold text-red-700">
            Indisponível no momento. Remova o item para continuar.
          </p>
        ) : (
          <>
            {available !== undefined && (
              <p className="text-sm text-amber-700">
                Só temos {available} {available === 1 ? 'unidade' : 'unidades'} desta opção. A
                quantidade foi ajustada.
              </p>
            )}
            <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-2">
              <QuantityStepper line={line} />
              <div className="text-right">
                {line.quantity > 1 && (
                  <p className="text-xs text-stone-500">{formatMoney(line.unitPriceCents)} cada</p>
                )}
                <p className="font-bold text-stone-900">{formatMoney(line.totalCents)}</p>
              </div>
            </div>
          </>
        )}
      </div>
    </li>
  );
}

/** [ − ] 2 [ + ] */
function QuantityStepper({ line }: { line: CartQuoteItem }) {
  const buttonClass =
    'flex size-10 items-center justify-center text-stone-700 hover:bg-brand-50 disabled:cursor-not-allowed disabled:text-stone-300 disabled:hover:bg-transparent';
  return (
    <div
      className="flex items-center rounded-full border border-stone-300"
      role="group"
      aria-label="Quantidade"
    >
      <button
        type="button"
        className={`${buttonClass} rounded-l-full`}
        onClick={() => cartActions.setQuantity(line.variantId, line.quantity - 1)}
        disabled={line.quantity <= 1}
        aria-label="Diminuir quantidade"
      >
        <MinusIcon className="size-4" />
      </button>
      <span className="w-8 text-center font-semibold" aria-live="polite">
        {line.quantity}
      </span>
      <button
        type="button"
        className={`${buttonClass} rounded-r-full`}
        onClick={() => cartActions.setQuantity(line.variantId, line.quantity + 1)}
        disabled={line.quantity >= line.maxQuantity}
        aria-label="Aumentar quantidade"
      >
        <PlusIcon className="size-4" />
      </button>
    </div>
  );
}

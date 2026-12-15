import { useState } from 'react';
import { MAX_QUANTITY_PER_ITEM, MAX_CART_ITEMS, variantLabel } from '@loja/shared';
import { Link, useParams } from 'react-router';
import type { ProductDetail } from '@loja/shared';
import { ApiRequestError } from '../../api/client';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { PageTitle } from '../../components/ui/PageTitle';
import { PageSpinner } from '../../components/ui/Spinner';
import { NotFoundPage } from '../../routes/ErrorPages';
import { cartActions } from '../cart/use-cart';
import { WhatsAppButton } from '../whatsapp/WhatsAppButton';
import { productMessage } from '../whatsapp/whatsapp';
import { PriceTag, discountPercent } from './components/PriceTag';
import { ProductGallery } from './components/ProductGallery';
import { ProductGrid } from './components/ProductGrid';
import { FavoriteButton } from '../favorites/FavoriteButton';
import { VariantSelector } from './components/VariantSelector';
import { useProduct, useProductMatches, useProducts } from './use-catalog';
import {
  findSelectedVariant,
  getOptionGroups,
  initialSelection,
  selectOption,
  type Dimension,
} from './variant-picker';

/** /produto/:slug */
export function ProductPage() {
  const { slug = '' } = useParams();
  const product = useProduct(slug);

  if (product.isPending) return <PageSpinner />;
  if (product.isError) {
    if (product.error instanceof ApiRequestError && product.error.status === 404) {
      return <NotFoundPage />;
    }
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-10">
        <Alert>Não foi possível carregar o produto. Tente novamente.</Alert>
      </div>
    );
  }

  // A "key" zera a foto e a variação escolhidas ao ir para outro produto
  return <ProductView key={product.data.id} product={product.data} />;
}

function ProductView({ product }: { product: ProductDetail }) {
  const groups = getOptionGroups(product.variants);
  const [selection, setSelection] = useState(() => initialSelection(groups));
  const selected = findSelectedVariant(product.variants, groups, selection);
  const discount = discountPercent(product.priceCents, product.promoPriceCents);

  function handleSelect(key: Dimension, value: string) {
    setSelection((current) => selectOption(product.variants, current, key, value));
  }

  const missing = groups
    .filter((group) => !selection[group.key])
    .map((group) => group.label.toLowerCase());

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-10">
      <PageTitle title={product.name} />
      <meta name="description" content={product.description.slice(0, 160)} />

      {/* Trilha: Início › Brincos › Brinco Gota Cristal */}
      <nav aria-label="Você está em" className="mb-4 text-sm text-stone-500">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <Link to="/" className="hover:text-brand-700">
              Início
            </Link>
          </li>
          <li aria-hidden="true">›</li>
          <li>
            <Link
              to={`/produtos?categoria=${product.category.slug}`}
              className="hover:text-brand-700"
            >
              {product.category.name}
            </Link>
          </li>
          <li aria-hidden="true">›</li>
          <li aria-current="page" className="truncate text-stone-700">
            {product.name}
          </li>
        </ol>
      </nav>

      <div className="grid gap-8 md:grid-cols-2 md:gap-12">
        <ProductGallery images={product.images} name={product.name} />

        <div className="flex flex-col">
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">{product.name}</h1>
            <FavoriteButton
              productId={product.id}
              productName={product.name}
              className="size-11 shrink-0 border border-brand-100"
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <PriceTag
              priceCents={product.priceCents}
              promoPriceCents={product.promoPriceCents}
              size="lg"
            />
            {discount !== null && (
              <span className="rounded-full bg-brand-600 px-3 py-1 text-sm font-semibold text-white">
                -{discount}%
              </span>
            )}
          </div>

          {!product.inStock ? (
            <div className="mt-6 flex flex-col gap-3">
              <Alert variant="info">Este produto está esgotado no momento.</Alert>
              <AskOnWhatsApp product={product} variant={null} />
            </div>
          ) : (
            <>
              {groups.length > 0 && (
                <div className="mt-6">
                  <VariantSelector
                    variants={product.variants}
                    groups={groups}
                    selection={selection}
                    onSelect={handleSelect}
                  />
                </div>
              )}

              <div className="mt-6 flex flex-col gap-3">
                <StockStatus selected={selected} missing={missing} />
                {/* key: a mensagem "adicionado" some ao trocar de opção */}
                <AddToCart key={selected?.id ?? 'nenhuma'} variant={selected} />
                <AskOnWhatsApp product={product} variant={selected} />
              </div>
            </>
          )}

          <section className="mt-8 border-t border-brand-100 pt-6">
            <h2 className="font-bold text-stone-900">Descrição</h2>
            {/* whitespace-pre-line: respeita as quebras de linha que o admin digitou */}
            <p className="mt-2 whitespace-pre-line text-stone-700">{product.description}</p>
          </section>
        </div>
      </div>

      <MatchingProducts product={product} />
      <RelatedProducts product={product} />
    </div>
  );
}

function StockStatus({
  selected,
  missing,
}: {
  selected: ProductDetail['variants'][number] | null;
  missing: string[];
}) {
  // aria-live: o leitor de tela anuncia a mudança quando a pessoa escolhe outra opção
  let content;
  if (!selected) {
    content = (
      <span className="text-stone-600">
        Escolha {missing.join(' e ')} para ver a disponibilidade.
      </span>
    );
  } else if (!selected.inStock) {
    content = <span className="font-semibold text-red-700">Esgotado nesta opção</span>;
  } else if (selected.lowStock) {
    content = <span className="font-semibold text-amber-700">Últimas unidades!</span>;
  } else {
    content = <span className="font-semibold text-emerald-700">Disponível</span>;
  }
  return (
    <p className="text-sm" aria-live="polite">
      {content}
    </p>
  );
}

/** "Combina com": peças de outras categorias (mesma coleção e mesma cor primeiro). */
function MatchingProducts({ product }: { product: ProductDetail }) {
  const matches = useProductMatches(product.slug);
  if (!matches.data?.length) return null;

  return (
    <section className="mt-12 border-t border-brand-100 pt-8">
      <h2 className="text-xl font-bold text-stone-900">Combina com</h2>
      <p className="mt-1 text-sm text-stone-600">Peças para completar o seu look.</p>
      <div className="mt-4">
        <ProductGrid products={matches.data} />
      </div>
    </section>
  );
}

/** Outros produtos da mesma categoria. */
function RelatedProducts({ product }: { product: ProductDetail }) {
  const related = useProducts({ category: product.category.slug, pageSize: 5 });
  const items = related.data?.items.filter((p) => p.id !== product.id).slice(0, 4) ?? [];
  if (items.length === 0) return null;

  return (
    <section className="mt-12 border-t border-brand-100 pt-8">
      <h2 className="text-xl font-bold text-stone-900">Você também pode gostar</h2>
      <div className="mt-4">
        <ProductGrid products={items} />
      </div>
    </section>
  );
}

type Feedback = { variant: 'success' | 'error'; text: string };

/** Botão "Adicionar à sacola" e a mensagem que aparece depois de clicar. */
function AddToCart({ variant }: { variant: ProductDetail['variants'][number] | null }) {
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const canAdd = variant?.inStock === true;

  function handleAdd() {
    if (!variant) return;
    const result = cartActions.add(variant.id);
    if (result.ok) {
      setFeedback({ variant: 'success', text: 'Adicionado à sacola!' });
    } else if (result.reason === 'max-quantity') {
      setFeedback({
        variant: 'error',
        text: `Você já tem ${MAX_QUANTITY_PER_ITEM} unidades desta opção na sacola, o máximo por pedido.`,
      });
    } else {
      setFeedback({
        variant: 'error',
        text: `Sua sacola já tem ${MAX_CART_ITEMS} produtos diferentes. Finalize ou remova algum.`,
      });
    }
  }

  return (
    <>
      <Button onClick={handleAdd} disabled={!canAdd} className="w-full sm:w-auto">
        Adicionar à sacola
      </Button>
      {feedback && (
        <Alert variant={feedback.variant}>
          {feedback.text}{' '}
          <Link to="/sacola" className="font-semibold underline">
            Ver sacola
          </Link>
        </Alert>
      )}
    </>
  );
}

/** Pedir direto pelo WhatsApp, sem montar a sacola. Leva a variação, se já foi escolhida. */
function AskOnWhatsApp({
  product,
  variant,
}: {
  product: ProductDetail;
  variant: ProductDetail['variants'][number] | null;
}) {
  const message = productMessage({
    name: product.name,
    variantLabel: variant ? variantLabel(variant) : null,
    priceCents: product.promoPriceCents ?? product.priceCents,
    url: `${window.location.origin}/produto/${product.slug}`,
    inStock: product.inStock,
  });
  return (
    <WhatsAppButton message={message} className="w-full sm:w-auto">
      {product.inStock ? 'Pedir pelo WhatsApp' : 'Perguntar no WhatsApp'}
    </WhatsAppButton>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import type { HomeContent } from '@loja/shared';
import { ArrowLeftIcon, ArrowRightIcon } from '../../components/ui/icons';
import { ProductCard } from '../catalog/components/ProductCard';

/**
 * Fileira de produtos que rola para o lado: no celular, arrastando com o dedo
 * (cada card "encaixa" no lugar); no computador, também pelas setas.
 * Não gira sozinha: quem decide o que ver é a cliente.
 */
export function HighlightsRow({ highlights }: { highlights: HomeContent['highlights'] }) {
  const listRef = useRef<HTMLUListElement>(null);
  const [canScroll, setCanScroll] = useState({ back: false, forward: false });

  // Liga/desliga as setas conforme a posição (no começo não dá para voltar etc.)
  const updateArrows = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    setCanScroll({
      back: list.scrollLeft > 4,
      forward: list.scrollLeft + list.clientWidth < list.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    updateArrows();
    window.addEventListener('resize', updateArrows);
    return () => window.removeEventListener('resize', updateArrows);
  }, [updateArrows, highlights.products.length]);

  if (highlights.products.length === 0) return null;

  // Anda quase uma "tela" de cards por clique
  const scroll = (direction: 1 | -1) => {
    const list = listRef.current;
    if (list) list.scrollBy({ left: direction * list.clientWidth * 0.9, behavior: 'smooth' });
  };

  const arrowClass =
    'hidden size-10 items-center justify-center rounded-full border border-brand-200 bg-white text-brand-700 transition-colors hover:bg-brand-50 disabled:opacity-40 disabled:hover:bg-white sm:inline-flex';

  return (
    <section className="mx-auto mt-12 w-full max-w-6xl px-4" aria-labelledby="titulo-destaques">
      <div className="flex items-end justify-between gap-4">
        <h2 id="titulo-destaques" className="text-xl font-bold text-stone-900 sm:text-2xl">
          {highlights.title}
        </h2>
        <div className="flex gap-2">
          <button
            type="button"
            className={arrowClass}
            onClick={() => scroll(-1)}
            disabled={!canScroll.back}
            aria-label={`Voltar nos ${highlights.title.toLowerCase()}`}
          >
            <ArrowLeftIcon className="size-5" />
          </button>
          <button
            type="button"
            className={arrowClass}
            onClick={() => scroll(1)}
            disabled={!canScroll.forward}
            aria-label={`Ver mais ${highlights.title.toLowerCase()}`}
          >
            <ArrowRightIcon className="size-5" />
          </button>
        </div>
      </div>

      <ul
        ref={listRef}
        onScroll={updateArrows}
        className="-mx-4 mt-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:gap-5 [&::-webkit-scrollbar]:hidden"
      >
        {highlights.products.map((product) => (
          <li
            key={product.id}
            className="flex w-[44%] shrink-0 snap-start sm:w-[calc((100%-2*1.25rem)/3)] lg:w-[calc((100%-3*1.25rem)/4)]"
          >
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
    </section>
  );
}

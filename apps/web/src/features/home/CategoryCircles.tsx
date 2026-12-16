import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { CategorySummary } from '@loja/shared';
import { ArrowLeftIcon, ArrowRightIcon } from '../../components/ui/icons';

/**
 * Categorias da página inicial: bolinhas com foto (como os destaques do Instagram),
 * numa linha só que rola para o lado. Não importa quantas categorias existam:
 * ocupa sempre a mesma altura.
 */
export function CategoryCircles({ categories }: { categories: CategorySummary[] }) {
  const listRef = useRef<HTMLUListElement>(null);
  const [canScroll, setCanScroll] = useState({ back: false, forward: false });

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
  }, [updateArrows, categories.length]);

  const scroll = (direction: 1 | -1) => {
    const list = listRef.current;
    if (list) list.scrollBy({ left: direction * list.clientWidth * 0.8, behavior: 'smooth' });
  };

  const arrowClass =
    'hidden size-10 items-center justify-center rounded-full border border-brand-200 bg-white text-brand-700 transition-colors hover:bg-brand-50 disabled:opacity-40 disabled:hover:bg-white sm:inline-flex';
  const hasArrows = canScroll.back || canScroll.forward;

  return (
    <section className="mx-auto w-full max-w-6xl px-4" aria-labelledby="titulo-categorias">
      <div className="flex items-end justify-between gap-4">
        <h2 id="titulo-categorias" className="text-xl font-bold text-stone-900 sm:text-2xl">
          Categorias
        </h2>
        <div className="flex items-center gap-2">
          <Link to="/produtos" className="text-sm font-semibold text-brand-700 hover:underline">
            Ver tudo
          </Link>
          {hasArrows && (
            <>
              <button
                type="button"
                className={arrowClass}
                onClick={() => scroll(-1)}
                disabled={!canScroll.back}
                aria-label="Voltar nas categorias"
              >
                <ArrowLeftIcon className="size-5" />
              </button>
              <button
                type="button"
                className={arrowClass}
                onClick={() => scroll(1)}
                disabled={!canScroll.forward}
                aria-label="Mais categorias"
              >
                <ArrowRightIcon className="size-5" />
              </button>
            </>
          )}
        </div>
      </div>

      <ul
        ref={listRef}
        onScroll={updateArrows}
        className="-mx-4 mt-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:gap-5"
      >
        {categories.map((category) => (
          <li key={category.id} className="w-20 shrink-0 snap-start sm:w-24">
            <Link
              to={`/produtos?categoria=${category.slug}`}
              className="group flex flex-col items-center gap-2 text-center"
            >
              <span className="block size-18 rounded-full bg-linear-to-tr from-brand-300 to-brand-600 p-0.5 sm:size-22">
                <span className="block size-full overflow-hidden rounded-full border-2 border-white bg-brand-50">
                  {category.imageUrl ? (
                    <img
                      src={category.imageUrl}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover transition-transform group-hover:scale-105"
                    />
                  ) : (
                    <span className="flex size-full items-center justify-center font-script text-3xl text-brand-600">
                      {category.name.trim().charAt(0)}
                    </span>
                  )}
                </span>
              </span>
              <span className="line-clamp-2 text-xs leading-tight font-semibold text-stone-700 group-hover:text-brand-700 sm:text-sm">
                {category.name}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

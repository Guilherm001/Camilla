import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useCategories } from '../../features/catalog/use-catalog';
import { ChevronDownIcon } from '../ui/icons';

/** Computador: botão "Categorias" no topo que abre a lista de todas as categorias. */
export function CategoriesDropdown() {
  const categories = useCategories();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { pathname, search } = useLocation();

  // Fecha ao trocar de página, ao clicar fora e com a tecla Esc
  const [lastUrl, setLastUrl] = useState(pathname + search);
  if (pathname + search !== lastUrl) {
    setLastUrl(pathname + search);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!categories.data || categories.data.length === 0) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="menu-categorias"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
          open ? 'bg-brand-50 text-brand-700' : 'text-stone-700 hover:text-brand-700'
        }`}
      >
        Categorias
        <ChevronDownIcon className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div
          id="menu-categorias"
          className="absolute top-full left-1/2 z-40 mt-2 w-[min(32rem,90vw)] -translate-x-1/2 rounded-2xl border border-brand-100 bg-white p-3 shadow-lg"
        >
          <CategoryLinks onNavigate={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}

/** A lista de categorias em duas colunas (usada no menu do celular e no do computador). */
export function CategoryLinks({ onNavigate }: { onNavigate?: () => void }) {
  const categories = useCategories();
  if (!categories.data || categories.data.length === 0) return null;
  return (
    <ul className="grid grid-cols-2 gap-1">
      <li className="col-span-2">
        <Link
          to="/produtos"
          onClick={onNavigate}
          className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-50"
        >
          Ver todos os produtos
        </Link>
      </li>
      {categories.data.map((category) => (
        <li key={category.id}>
          <Link
            to={`/produtos?categoria=${category.slug}`}
            onClick={onNavigate}
            className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-stone-700 hover:bg-brand-50 hover:text-brand-700"
          >
            {category.imageUrl ? (
              <img
                src={category.imageUrl}
                alt=""
                loading="lazy"
                className="size-8 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span className="size-8 shrink-0 rounded-full bg-brand-50" aria-hidden />
            )}
            <span className="line-clamp-2 leading-tight">{category.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

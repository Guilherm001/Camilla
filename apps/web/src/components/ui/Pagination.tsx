import { ArrowLeftIcon, ArrowRightIcon } from './icons';

type PaginationProps = {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
};

/** "‹ Anterior   Página 2 de 5   Próxima ›" — some quando só existe uma página. */
export function Pagination({ page, totalPages, onChange }: PaginationProps) {
  if (totalPages <= 1) return null;

  const buttonClass =
    'inline-flex min-h-11 items-center gap-1 rounded-full px-4 text-sm font-semibold text-brand-700 hover:bg-brand-50 disabled:cursor-not-allowed disabled:text-stone-300 disabled:hover:bg-transparent';

  return (
    <nav className="mt-6 flex items-center justify-between gap-2" aria-label="Paginação">
      <button
        type="button"
        className={buttonClass}
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <ArrowLeftIcon className="size-4" /> Anterior
      </button>
      <p className="text-sm text-stone-600" aria-current="page">
        Página {page} de {totalPages}
      </p>
      <button
        type="button"
        className={buttonClass}
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        Próxima <ArrowRightIcon className="size-4" />
      </button>
    </nav>
  );
}

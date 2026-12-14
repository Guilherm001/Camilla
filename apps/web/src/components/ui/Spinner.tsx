export function Spinner({ className = 'size-8' }: { className?: string }) {
  return (
    <span
      className={`inline-block animate-spin rounded-full border-2 border-current border-r-transparent ${className}`}
      aria-hidden="true"
    />
  );
}

export function PageSpinner() {
  return (
    <div className="flex flex-1 items-center justify-center py-24 text-brand-500" role="status">
      <Spinner />
      <span className="sr-only">Carregando…</span>
    </div>
  );
}

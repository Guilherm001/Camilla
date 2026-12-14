import type { ComponentProps } from 'react';
import { SearchIcon } from './icons';

/** Campo de busca com lupa. O rótulo fica escondido visualmente, mas o leitor de tela lê. */
export function SearchField({
  label,
  className = '',
  ...props
}: ComponentProps<'input'> & { label: string }) {
  return (
    <label className={`relative block ${className}`}>
      <span className="sr-only">{label}</span>
      <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-stone-400" />
      <input
        type="search"
        className="h-12 w-full rounded-full border border-stone-300 bg-white pr-4 pl-11 text-base text-stone-900 placeholder:text-stone-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-200 focus:outline-none"
        {...props}
      />
    </label>
  );
}

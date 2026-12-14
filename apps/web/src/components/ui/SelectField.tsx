import { useId, type ComponentProps } from 'react';

/** Uma opção pode ser só o texto ("SP") ou valor + rótulo ({ value: 'uuid', label: 'Anéis' }). */
type Option = string | { value: string; label: string };

type SelectFieldProps = ComponentProps<'select'> & {
  label: string;
  error?: string;
  options: readonly Option[];
  /** Texto da primeira opção (vazia). Passe null para não ter opção vazia. */
  placeholder?: string | null;
};

/** Lista de opções com rótulo e erro. Funciona com o register do react-hook-form. */
export function SelectField({
  label,
  error,
  options,
  placeholder = 'Selecione',
  className = '',
  ...props
}: SelectFieldProps) {
  const id = useId();
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-sm font-semibold text-stone-700">
        {label}
      </label>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`h-12 w-full rounded-xl border bg-white px-3 text-base text-stone-900 focus:border-brand-500 focus:ring-2 focus:ring-brand-200 focus:outline-none ${
          error ? 'border-red-400' : 'border-stone-300'
        }`}
        {...props}
      >
        {placeholder !== null && <option value="">{placeholder}</option>}
        {options.map((option) => {
          const { value, label } =
            typeof option === 'string' ? { value: option, label: option } : option;
          return (
            <option key={value} value={value}>
              {label}
            </option>
          );
        })}
      </select>
      {error && (
        <p id={`${id}-error`} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

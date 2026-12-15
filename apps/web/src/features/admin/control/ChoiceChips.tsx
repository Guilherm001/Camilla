/** Escolha única com botões grandes (mais fácil no celular que uma lista suspensa). */
export function ChoiceChips<T extends string>({
  label,
  options,
  value,
  error,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | '';
  error?: string;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-semibold text-stone-700">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.value)}
              className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors ${
                active
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : 'border-stone-300 bg-white text-stone-700 hover:border-brand-400'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
    </fieldset>
  );
}

import { useId, type ComponentProps } from 'react';

type TextAreaFieldProps = ComponentProps<'textarea'> & {
  label: string;
  error?: string;
  hint?: string;
};

/** Caixa de texto de várias linhas, com rótulo, dica e erro (mesmo visual do TextField). */
export function TextAreaField({
  label,
  error,
  hint,
  className = '',
  ...props
}: TextAreaFieldProps) {
  const id = useId();
  const messageId = `${id}-message`;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-sm font-semibold text-stone-700">
        {label}
      </label>
      <textarea
        id={id}
        rows={5}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? messageId : undefined}
        className={`w-full rounded-xl border bg-white px-4 py-3 text-base text-stone-900 placeholder:text-stone-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-200 focus:outline-none ${
          error ? 'border-red-400' : 'border-stone-300'
        }`}
        {...props}
      />
      {error ? (
        <p id={messageId} className="text-sm text-red-700">
          {error}
        </p>
      ) : (
        hint && (
          <p id={messageId} className="text-xs text-stone-500">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

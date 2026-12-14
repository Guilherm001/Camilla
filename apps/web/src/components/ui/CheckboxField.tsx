import type { ComponentProps } from 'react';

/** Caixinha de marcar com o texto ao lado (clicar no texto também marca). */
export function CheckboxField({
  label,
  description,
  className = '',
  ...props
}: ComponentProps<'input'> & { label: string; description?: string }) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 ${className}`}>
      <input
        type="checkbox"
        className="mt-0.5 size-5 shrink-0 cursor-pointer accent-brand-600"
        {...props}
      />
      <span>
        <span className="block text-sm font-semibold text-stone-800">{label}</span>
        {description && <span className="block text-sm text-stone-500">{description}</span>}
      </span>
    </label>
  );
}

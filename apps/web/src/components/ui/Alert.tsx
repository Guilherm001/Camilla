import type { ReactNode } from 'react';

const styles = {
  error: 'border-red-200 bg-red-50 text-red-800',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  info: 'border-brand-200 bg-brand-50 text-brand-900',
};

export function Alert({
  variant = 'error',
  children,
}: {
  variant?: keyof typeof styles;
  children: ReactNode;
}) {
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`rounded-xl border px-4 py-3 text-sm ${styles[variant]}`}
    >
      {children}
    </div>
  );
}

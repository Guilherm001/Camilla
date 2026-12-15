import type { ReactNode } from 'react';

/** Bloco branco com título, usado nas seções de Configurações. */
export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-brand-100 bg-white p-5 sm:p-6">
      <h2 className="mb-4 font-bold text-stone-900">{title}</h2>
      {children}
    </section>
  );
}

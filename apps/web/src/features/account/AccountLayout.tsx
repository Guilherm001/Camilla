import type { ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router';
import { useSession } from '../auth/use-session';

const tabs = [
  { to: '/minha-conta', label: 'Meus dados', end: true },
  { to: '/minha-conta/enderecos', label: 'Endereços', end: false },
  { to: '/minha-conta/seguranca', label: 'Segurança', end: false },
];

/** Moldura da área "Minha conta": título + abas. Cada aba é uma rota filha (Outlet). */
export function AccountLayout() {
  const { user } = useSession();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-bold text-stone-900">Minha conta</h1>
      {user && <p className="mt-1 text-stone-600">Olá, {user.name.split(' ')[0]}!</p>}

      {/* No celular as abas rolam para o lado se não couberem */}
      <nav
        className="-mx-4 mt-6 flex gap-2 overflow-x-auto overflow-y-hidden border-b border-brand-100 px-4 [scrollbar-width:none]"
        aria-label="Seções da conta"
      >
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `-mb-px shrink-0 border-b-2 px-3 py-3 text-sm font-semibold whitespace-nowrap transition-colors ${
                isActive
                  ? 'border-brand-600 text-brand-700'
                  : 'border-transparent text-stone-500 hover:text-brand-700'
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-6">
        <Outlet />
      </div>
    </div>
  );
}

/** Cartão branco com título, usado nas seções da conta. */
export function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-brand-100 bg-white p-5 sm:p-6">
      <h2 className="text-lg font-bold text-stone-900">{title}</h2>
      {description && <p className="mt-1 text-sm text-stone-600">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

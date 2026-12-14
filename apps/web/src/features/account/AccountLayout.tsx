import type { ReactNode } from 'react';
import { Outlet } from 'react-router';
import { TabNav, type Tab } from '../../components/ui/TabNav';
import { useSession } from '../auth/use-session';

const tabs: Tab[] = [
  { to: '/minha-conta', label: 'Meus dados', end: true },
  { to: '/minha-conta/pedidos', label: 'Pedidos', end: false },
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

      <div className="mt-6">
        <TabNav tabs={tabs} label="Seções da conta" />
      </div>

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

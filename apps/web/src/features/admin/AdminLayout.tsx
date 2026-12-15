import type { ReactNode } from 'react';
import { Outlet } from 'react-router';
import { TabNav, type Tab } from '../../components/ui/TabNav';

const tabs: Tab[] = [
  { to: '/admin', label: 'Resumo', end: true },
  { to: '/admin/pedidos', label: 'Pedidos' },
  { to: '/admin/produtos', label: 'Produtos' },
  { to: '/admin/categorias', label: 'Categorias' },
  { to: '/admin/colecoes', label: 'Coleções' },
  { to: '/admin/cupons', label: 'Cupons' },
  { to: '/admin/clientes', label: 'Clientes' },
  { to: '/admin/pagina-inicial', label: 'Página inicial' },
  { to: '/admin/configuracoes', label: 'Configurações' },
];

/** Moldura do painel: título + abas das seções. Cada seção é uma rota filha (Outlet). */
export function AdminLayout() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-10">
      <p className="text-sm font-semibold tracking-wide text-brand-600 uppercase">
        Área administrativa
      </p>
      <h1 className="mt-1 text-2xl font-bold text-stone-900">Painel da loja</h1>

      <div className="mt-6">
        <TabNav tabs={tabs} label="Seções do painel" />
      </div>

      <div className="mt-6">
        <Outlet />
      </div>
    </div>
  );
}

/** Título de uma seção do painel, com espaço para um botão de ação à direita. */
export function AdminHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 className="text-xl font-bold text-stone-900">{title}</h2>
        {description && <p className="mt-1 text-sm text-stone-600">{description}</p>}
      </div>
      {action}
    </div>
  );
}

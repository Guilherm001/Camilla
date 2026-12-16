import { useState, type ComponentType, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import {
  BagIcon,
  ChartIcon,
  ChevronDownIcon,
  FolderIcon,
  GearIcon,
  HandCoinIcon,
  ImageIcon,
  ReceiptIcon,
  SparkleIcon,
  TicketIcon,
  TrendIcon,
  UsersIcon,
  WalletIcon,
} from '../../components/ui/icons';

type Section = {
  to: string;
  label: string;
  end?: boolean;
  Icon: ComponentType<{ className?: string }>;
};

const sections: Section[] = [
  { to: '/admin', label: 'Resumo', end: true, Icon: ChartIcon },
  { to: '/admin/relatorios', label: 'Relatórios', Icon: TrendIcon },
  { to: '/admin/pedidos', label: 'Pedidos', Icon: ReceiptIcon },
  { to: '/admin/vendas', label: 'Vendas por fora', Icon: HandCoinIcon },
  { to: '/admin/caixa', label: 'Compras e gastos', Icon: WalletIcon },
  { to: '/admin/produtos', label: 'Produtos', Icon: BagIcon },
  { to: '/admin/categorias', label: 'Categorias', Icon: FolderIcon },
  { to: '/admin/colecoes', label: 'Coleções', Icon: SparkleIcon },
  { to: '/admin/cupons', label: 'Cupons', Icon: TicketIcon },
  { to: '/admin/clientes', label: 'Clientes', Icon: UsersIcon },
  { to: '/admin/pagina-inicial', label: 'Página inicial', Icon: ImageIcon },
  { to: '/admin/configuracoes', label: 'Configurações', Icon: GearIcon },
];

/** A seção em que a pessoa está (inclui as páginas de dentro, ex.: /admin/produtos/123). */
function currentSection(path: string) {
  // O comprovante fica dentro da seção de onde ele veio (pedidos ou vendas por fora)
  const pathname = path
    .replace(/^\/admin\/comprovante\/pedido/, '/admin/pedidos')
    .replace(/^\/admin\/comprovante\/venda/, '/admin/vendas');
  return (
    sections.find((s) => (s.end ? pathname === s.to : pathname.startsWith(s.to))) ?? sections[0]!
  );
}

/** Moldura do painel: título + seções. Cada seção é uma rota filha (Outlet). */
export function AdminLayout() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-10">
      <p className="text-sm font-semibold tracking-wide text-brand-600 uppercase">
        Área administrativa
      </p>
      <h1 className="mt-1 text-2xl font-bold text-stone-900">Painel da loja</h1>

      {/* Computador: botões que quebram linha. Celular: botão que abre a grade de seções. */}
      <DesktopSectionNav />
      <MobileSectionMenu />

      <div className="mt-6">
        <Outlet />
      </div>
    </div>
  );
}

/**
 * Computador: todas as seções à vista, em botões com ícone que quebram linha
 * (12 seções não cabem numa linha só; antes as últimas ficavam cortadas).
 */
function DesktopSectionNav() {
  const { pathname } = useLocation();
  const current = currentSection(pathname);
  return (
    <nav
      aria-label="Seções do painel"
      className="mt-6 hidden flex-wrap gap-2 border-b border-brand-100 pb-4 md:flex"
    >
      {sections.map((section) => {
        const active = section === current;
        return (
          <Link
            key={section.to}
            to={section.to}
            aria-current={active ? 'page' : undefined}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors ${
              active
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-brand-100 bg-white text-stone-600 hover:border-brand-300 hover:text-brand-700'
            }`}
          >
            <section.Icon className="size-4 shrink-0" />
            {section.label}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Celular: as abas não cabem numa linha. Fica um botão grande com a seção atual
 * (preso no topo ao rolar); ao tocar, abre uma grade com todas as seções.
 */
function MobileSectionMenu() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  // Fecha ao trocar de página (inclusive pelo voltar do navegador)
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }
  const current = currentSection(pathname);

  return (
    <nav
      aria-label="Seções do painel"
      className="sticky top-18 z-20 -mx-4 mt-4 border-b border-brand-100 bg-white/95 px-4 py-2 backdrop-blur md:hidden"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="secoes-painel"
        className="flex w-full items-center gap-3 rounded-2xl border border-brand-200 bg-white px-4 py-3 text-left"
      >
        <current.Icon className="size-6 shrink-0 text-brand-600" />
        <span className="flex-1">
          <span className="block text-xs font-semibold text-stone-500">Você está em</span>
          <span className="block font-bold text-stone-900">{current.label}</span>
        </span>
        <span className="flex items-center gap-1 text-sm font-semibold text-brand-700">
          {open ? 'Fechar' : 'Trocar'}
          <ChevronDownIcon className={`size-5 transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>

      {open && (
        <ul id="secoes-painel" className="grid grid-cols-3 gap-2 pt-3 pb-2">
          {sections.map((section) => {
            const active = section === current;
            return (
              <li key={section.to}>
                <NavLink
                  to={section.to}
                  end={section.end}
                  onClick={() => setOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex h-full min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border px-1 py-3 text-center text-xs font-semibold ${
                    active
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-brand-100 bg-brand-50/60 text-stone-700 active:bg-brand-100'
                  }`}
                >
                  <section.Icon className="size-6" />
                  {section.label}
                </NavLink>
              </li>
            );
          })}
        </ul>
      )}
    </nav>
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

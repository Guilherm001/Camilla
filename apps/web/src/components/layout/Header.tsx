import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { useLogout, useSession } from '../../features/auth/use-session';
import { CloseIcon, MenuIcon, UserIcon } from '../ui/icons';
import { Logo } from './Logo';

type NavItem = { to: string; label: string };

export function Header() {
  const { user, isAdmin } = useSession();
  const logout = useLogout();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  const items: NavItem[] = [
    { to: '/', label: 'Início' },
    { to: '/produtos', label: 'Produtos' },
  ];
  if (user) items.push({ to: '/minha-conta', label: 'Minha conta' });
  if (isAdmin) items.push({ to: '/admin', label: 'Painel admin' });

  function handleLogout() {
    closeMenu();
    logout.mutate(undefined, { onSettled: () => navigate('/') });
  }

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
      isActive ? 'bg-brand-50 text-brand-700' : 'text-stone-700 hover:text-brand-700'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-brand-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-4 px-4">
        <Logo onClick={closeMenu} />

        {/* Menu do computador (md = telas a partir de 768px) */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Menu principal">
          {items.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={linkClass}>
              {item.label}
            </NavLink>
          ))}
          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-full px-4 py-2 text-sm font-semibold text-stone-500 hover:text-brand-700"
            >
              Sair
            </button>
          ) : (
            <NavLink
              to="/entrar"
              className="ml-2 inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              <UserIcon className="size-4" /> Entrar
            </NavLink>
          )}
        </nav>

        {/* Botão do menu no celular */}
        <button
          type="button"
          className="-mr-2 rounded-full p-2 text-stone-700 md:hidden"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-controls="menu-celular"
          aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
        >
          {menuOpen ? <CloseIcon /> : <MenuIcon />}
        </button>
      </div>

      {/* Menu do celular */}
      {menuOpen && (
        <nav
          id="menu-celular"
          className="border-t border-brand-100 bg-white px-4 pt-2 pb-6 md:hidden"
          aria-label="Menu principal"
        >
          {user && (
            <p className="px-4 py-3 text-sm text-stone-500">
              Olá, <strong className="text-stone-800">{user.name.split(' ')[0]}</strong>
            </p>
          )}
          <ul className="flex flex-col">
            {items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === '/'}
                  onClick={closeMenu}
                  className={({ isActive }) =>
                    `block rounded-xl px-4 py-3 text-base font-semibold ${
                      isActive ? 'bg-brand-50 text-brand-700' : 'text-stone-700'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
          <div className="mt-4 border-t border-brand-100 pt-4">
            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="w-full rounded-full border border-brand-300 py-3 font-semibold text-brand-700"
              >
                Sair
              </button>
            ) : (
              <div className="flex flex-col gap-3">
                <NavLink
                  to="/entrar"
                  onClick={closeMenu}
                  className="rounded-full bg-brand-600 py-3 text-center font-semibold text-white"
                >
                  Entrar
                </NavLink>
                <NavLink
                  to="/cadastro"
                  onClick={closeMenu}
                  className="rounded-full border border-brand-300 py-3 text-center font-semibold text-brand-700"
                >
                  Criar conta
                </NavLink>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}

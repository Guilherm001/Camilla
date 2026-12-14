import { NavLink } from 'react-router';

export type Tab = { to: string; label: string; end?: boolean };

/** Abas que são links (cada aba é uma rota). No celular, rolam para o lado se não couberem. */
export function TabNav({ tabs, label }: { tabs: Tab[]; label: string }) {
  return (
    <nav
      className="-mx-4 flex gap-2 overflow-x-auto overflow-y-hidden border-b border-brand-100 px-4 [scrollbar-width:none]"
      aria-label={label}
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
  );
}

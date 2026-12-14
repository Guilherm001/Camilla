import { createBrowserRouter } from 'react-router';
import { RootLayout } from '../components/layout/RootLayout';
import { CatalogPage } from '../features/catalog/CatalogPage';
import { ProductPage } from '../features/catalog/ProductPage';
import { AccountLayout } from '../features/account/AccountLayout';
import { AddressesPage } from '../features/account/AddressesPage';
import { ProfilePage } from '../features/account/ProfilePage';
import { SecurityPage } from '../features/account/SecurityPage';
import { LoginPage } from '../features/auth/LoginPage';
import { RegisterPage } from '../features/auth/RegisterPage';
import { HomePage } from '../features/home/HomePage';
import { PrivacyPage } from '../features/legal/PrivacyPage';
import { ErrorPage, NotFoundPage } from './ErrorPages';
import { GuestOnly, RequireAdmin, RequireAuth } from './guards';

// Mapa de páginas do site. As rotas "sem path" (só com element) servem para
// aplicar um layout ou uma guarda a um grupo de páginas.
// O painel admin é carregado sob demanda (vira um arquivo .js separado no build).
type AdminPages = typeof import('../features/admin/admin-pages');
const adminPage = (name: keyof AdminPages) => async () => ({
  Component: (await import('../features/admin/admin-pages'))[name],
});

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'produtos', element: <CatalogPage /> },
      { path: 'produto/:slug', element: <ProductPage /> },
      { path: 'privacidade', element: <PrivacyPage /> },

      // Só para quem NÃO está logado
      {
        element: <GuestOnly />,
        children: [
          { path: 'entrar', element: <LoginPage /> },
          { path: 'cadastro', element: <RegisterPage /> },
        ],
      },

      // Só para quem está logado
      {
        element: <RequireAuth />,
        children: [
          {
            path: 'minha-conta',
            element: <AccountLayout />,
            children: [
              { index: true, element: <ProfilePage /> },
              { path: 'enderecos', element: <AddressesPage /> },
              { path: 'seguranca', element: <SecurityPage /> },
            ],
          },
        ],
      },

      // Só para admins
      {
        path: 'admin',
        element: <RequireAdmin />,
        children: [
          {
            lazy: adminPage('AdminLayout'),
            children: [
              { index: true, lazy: adminPage('AdminHomePage') },
              { path: 'produtos', lazy: adminPage('ProductsPage') },
              { path: 'produtos/novo', lazy: adminPage('ProductFormPage') },
              { path: 'produtos/:id', lazy: adminPage('ProductFormPage') },
              { path: 'categorias', lazy: adminPage('CategoriesPage') },
              { path: 'clientes', lazy: adminPage('CustomersPage') },
            ],
          },
        ],
      },

      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

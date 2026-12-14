import { createBrowserRouter } from 'react-router';
import { RootLayout } from '../components/layout/RootLayout';
import { AccountLayout } from '../features/account/AccountLayout';
import { AddressesPage } from '../features/account/AddressesPage';
import { ProfilePage } from '../features/account/ProfilePage';
import { SecurityPage } from '../features/account/SecurityPage';
import { AdminHomePage } from '../features/admin/AdminHomePage';
import { LoginPage } from '../features/auth/LoginPage';
import { RegisterPage } from '../features/auth/RegisterPage';
import { HomePage } from '../features/home/HomePage';
import { PrivacyPage } from '../features/legal/PrivacyPage';
import { ErrorPage, NotFoundPage } from './ErrorPages';
import { GuestOnly, RequireAdmin, RequireAuth } from './guards';

// Mapa de páginas do site. As rotas "sem path" (só com element) servem para
// aplicar um layout ou uma guarda a um grupo de páginas.
export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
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
        children: [{ index: true, element: <AdminHomePage /> }],
      },

      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

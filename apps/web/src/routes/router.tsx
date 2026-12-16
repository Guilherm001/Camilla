import { createBrowserRouter } from 'react-router';
import { RootLayout } from '../components/layout/RootLayout';
import { CartPage } from '../features/cart/CartPage';
import { FavoritesPage } from '../features/favorites/FavoritesPage';
import { CatalogPage } from '../features/catalog/CatalogPage';
import { ProductPage } from '../features/catalog/ProductPage';
import { HomePage } from '../features/home/HomePage';
import { PrivacyPage } from '../features/legal/PrivacyPage';
import { ErrorPage, NotFoundPage } from './ErrorPages';
import { GuestOnly, RequireAdmin, RequireAuth } from './guards';

// Mapa de páginas do site. As rotas "sem path" (só com element) servem para
// aplicar um layout ou uma guarda a um grupo de páginas.
//
// Carregamento sob demanda (lazy): o painel admin e as telas de conta viram arquivos
// .js separados no build, baixados só quando alguém abre essas páginas.
// A vitrine, que é o que a maioria dos visitantes vê, fica leve.
type AdminPages = typeof import('../features/admin/admin-pages');
const adminPage = (name: keyof AdminPages) => async () => ({
  Component: (await import('../features/admin/admin-pages'))[name],
});
type AccountPages = typeof import('../features/account/account-pages');
const accountPage = (name: keyof AccountPages) => async () => ({
  Component: (await import('../features/account/account-pages'))[name],
});

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'produtos', element: <CatalogPage /> },
      { path: 'produto/:slug', element: <ProductPage /> },
      { path: 'sacola', element: <CartPage /> },
      { path: 'favoritos', element: <FavoritesPage /> },
      { path: 'privacidade', element: <PrivacyPage /> },
      // Fora do GuestOnly: o link do e-mail precisa abrir mesmo com alguém logado
      { path: 'redefinir-senha', lazy: accountPage('ResetPasswordPage') },

      // Só para quem NÃO está logado
      {
        element: <GuestOnly />,
        children: [
          { path: 'entrar', lazy: accountPage('LoginPage') },
          { path: 'cadastro', lazy: accountPage('RegisterPage') },
          { path: 'esqueci-senha', lazy: accountPage('ForgotPasswordPage') },
        ],
      },

      // Só para quem está logado
      {
        element: <RequireAuth />,
        children: [
          { path: 'finalizar', lazy: accountPage('CheckoutPage') },
          { path: 'pedido-confirmado/:number', lazy: accountPage('OrderConfirmedPage') },
          {
            path: 'minha-conta',
            lazy: accountPage('AccountLayout'),
            children: [
              { index: true, lazy: accountPage('ProfilePage') },
              { path: 'enderecos', lazy: accountPage('AddressesPage') },
              { path: 'pedidos', lazy: accountPage('MyOrdersPage') },
              { path: 'pedidos/:number', lazy: accountPage('MyOrderPage') },
              { path: 'seguranca', lazy: accountPage('SecurityPage') },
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
              { path: 'colecoes', lazy: adminPage('CollectionsPage') },
              { path: 'cupons', lazy: adminPage('CouponsPage') },
              { path: 'pedidos', lazy: adminPage('OrdersPage') },
              { path: 'pedidos/:number', lazy: adminPage('OrderPage') },
              { path: 'clientes', lazy: adminPage('CustomersPage') },
              {
                path: 'clientes/historico/:kind/:id',
                lazy: adminPage('CustomerHistoryPage'),
              },
              { path: 'comprovante/:kind/:ref', lazy: adminPage('ReceiptPage') },
              { path: 'relatorios', lazy: adminPage('ReportsPage') },
              { path: 'vendas', lazy: adminPage('ManualSalesPage') },
              { path: 'vendas/nova', lazy: adminPage('ManualSaleFormPage') },
              { path: 'caixa', lazy: adminPage('CashPage') },
              { path: 'caixa/compra-nova', lazy: adminPage('PurchaseFormPage') },
              { path: 'pagina-inicial', lazy: adminPage('BannerPage') },
              { path: 'configuracoes', lazy: adminPage('SettingsPage') },
            ],
          },
        ],
      },

      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

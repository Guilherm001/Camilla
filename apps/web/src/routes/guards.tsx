import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router';
import { PageSpinner } from '../components/ui/Spinner';
import { useSession } from '../features/auth/use-session';
import { safeRedirect } from '../lib/format';

// "Guardas" de rota: componentes que decidem se a pessoa pode ver as páginas filhas.
// IMPORTANTE: isso é só conforto visual. Quem protege os dados de verdade é a API
// (requireAuth / requireRole), porque o código do front pode ser alterado por qualquer um.

/** Só para quem está logado. Senão, manda para o login e volta depois. */
export function RequireAuth() {
  const { user, isLoading } = useSession();
  const location = useLocation();

  if (isLoading) return <PageSpinner />;
  if (!user) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/entrar?redirect=${redirect}`} replace />;
  }
  return <Outlet />;
}

/** Só para admins. Cliente logado é mandado para a página inicial. */
export function RequireAdmin() {
  const { user, isAdmin, isLoading } = useSession();
  const location = useLocation();

  if (isLoading) return <PageSpinner />;
  if (!user) {
    const redirect = encodeURIComponent(location.pathname);
    return <Navigate to={`/entrar?redirect=${redirect}`} replace />;
  }
  if (!isAdmin) return <Navigate to="/" replace />;
  return <Outlet />;
}

/**
 * Só para quem NÃO está logado (login e cadastro).
 * Quando o login dá certo, a sessão é atualizada e este componente
 * redireciona sozinho: para o `?redirect=`, para o painel (admin) ou para o início.
 */
export function GuestOnly() {
  const { user, isAdmin, isLoading } = useSession();
  const [searchParams] = useSearchParams();

  if (isLoading) return <PageSpinner />;
  if (user) {
    const target = safeRedirect(searchParams.get('redirect')) ?? (isAdmin ? '/admin' : '/');
    return <Navigate to={target} replace />;
  }
  return <Outlet />;
}

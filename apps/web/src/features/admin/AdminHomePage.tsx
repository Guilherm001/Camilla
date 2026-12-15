import { Link } from 'react-router';
import { PageTitle } from '../../components/ui/PageTitle';
import { ArrowRightIcon } from '../../components/ui/icons';
import {
  useAdminCategories,
  useAdminCustomers,
  useAdminOrders,
  useAdminProducts,
} from './use-admin';

/** Resumo do painel: atalhos para cada seção com os totais. */
export function AdminHomePage() {
  // pageSize 1: só precisamos do "total" que vem na resposta paginada
  const products = useAdminProducts({ pageSize: 1 });
  const inactive = useAdminProducts({ pageSize: 1, status: 'inactive' });
  const categories = useAdminCategories();
  const customers = useAdminCustomers({ pageSize: 1 });
  const orders = useAdminOrders({ pageSize: 1 });
  const awaitingPayment = useAdminOrders({ pageSize: 1, status: 'AWAITING_PAYMENT' });
  const shippingPending = useAdminOrders({ pageSize: 1, shippingPending: true });
  const pendingCount = shippingPending.data?.total ?? 0;

  const cards = [
    {
      to: '/admin/pedidos',
      title: 'Pedidos',
      count: orders.data?.total,
      detail:
        awaitingPayment.data && awaitingPayment.data.total > 0
          ? `${awaitingPayment.data.total} aguardando pagamento`
          : 'Pedidos feitos na loja',
    },
    {
      to: '/admin/produtos',
      title: 'Produtos',
      count: products.data?.total,
      detail:
        inactive.data && inactive.data.total > 0
          ? `${inactive.data.total} inativo(s), fora da vitrine`
          : 'Produtos, variações, fotos e estoque',
    },
    {
      to: '/admin/categorias',
      title: 'Categorias',
      count: categories.data?.length,
      detail: 'Organizam os produtos da vitrine',
    },
    {
      to: '/admin/clientes',
      title: 'Clientes',
      count: customers.data?.total,
      detail: 'Clientes cadastrados na loja',
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <PageTitle title="Painel admin" />
      {pendingCount > 0 && (
        <Link
          to="/admin/pedidos?situacao=frete-a-definir"
          className="flex items-center justify-between gap-3 rounded-2xl border-2 border-orange-200 bg-orange-50 p-4 text-sm text-stone-800 hover:border-orange-300 sm:col-span-2 lg:col-span-4"
        >
          <span>
            <strong>
              {pendingCount === 1
                ? '1 pedido com motoboy espera'
                : `${pendingCount} pedidos com motoboy esperam`}{' '}
              o valor do frete.
            </strong>{' '}
            A cliente só consegue pagar depois que você informar.
          </span>
          <ArrowRightIcon className="size-5 shrink-0 text-orange-700" />
        </Link>
      )}
      {cards.map((card) => (
        <Link
          key={card.to}
          to={card.to}
          className="group rounded-2xl border border-brand-100 bg-white p-6 transition-colors hover:border-brand-300"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-stone-900">{card.title}</h2>
            <ArrowRightIcon className="size-5 text-brand-400 transition-transform group-hover:translate-x-1" />
          </div>
          <p className="mt-3 text-3xl font-bold text-brand-700">{card.count ?? '–'}</p>
          <p className="mt-1 text-sm text-stone-600">{card.detail}</p>
        </Link>
      ))}
    </div>
  );
}

import { Link } from 'react-router';
import { PageTitle } from '../../components/ui/PageTitle';
import { ButtonLink } from '../../components/ui/Button';
import { ArrowRightIcon, PlusIcon } from '../../components/ui/icons';
import { formatMoney } from '../../lib/money';
import { presetPeriod, todayInBrazil } from './control/period';
import {
  useAdminCategories,
  useAdminCustomers,
  useAdminOrders,
  useAdminProducts,
  useSalesReport,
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
  const today = todayInBrazil();
  const todayReport = useSalesReport({ ...presetPeriod('hoje', today), source: 'all' });
  const monthReport = useSalesReport({ ...presetPeriod('mes', today), source: 'all' });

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
      <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
        <ButtonLink to="/admin/vendas/nova">
          <PlusIcon className="size-5" /> Registrar venda
        </ButtonLink>
        <ButtonLink to="/admin/caixa/compra-nova" variant="secondary">
          <PlusIcon className="size-5" /> Registrar compra
        </ButtonLink>
        <ButtonLink to="/admin/caixa?aba=gastos" variant="secondary">
          <PlusIcon className="size-5" /> Registrar gasto
        </ButtonLink>
      </div>
      <SalesCard
        to="/admin/relatorios?periodo=hoje"
        title="Vendas de hoje"
        report={todayReport.data}
      />
      <SalesCard
        to="/admin/relatorios?periodo=mes"
        title="Vendas do mês"
        report={monthReport.data}
      />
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

/** Cartão com o total vendido (site + por fora) e o saldo do período. */
function SalesCard({
  to,
  title,
  report,
}: {
  to: string;
  title: string;
  report?: { totals: { revenueCents: number; salesCount: number }; cash: { balanceCents: number } };
}) {
  return (
    <Link
      to={to}
      className="group rounded-2xl border border-brand-200 bg-brand-50/60 p-6 transition-colors hover:border-brand-400 sm:col-span-1 lg:col-span-2"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold text-stone-900">{title}</h2>
        <ArrowRightIcon className="size-5 text-brand-400 transition-transform group-hover:translate-x-1" />
      </div>
      <p className="mt-3 text-3xl font-bold text-brand-700 tabular-nums">
        {report ? formatMoney(report.totals.revenueCents) : '–'}
      </p>
      <p className="mt-1 text-sm text-stone-600">
        {report
          ? `${report.totals.salesCount} ${report.totals.salesCount === 1 ? 'venda' : 'vendas'} · saldo ${formatMoney(report.cash.balanceCents)}`
          : 'Site + vendas por fora'}
      </p>
    </Link>
  );
}

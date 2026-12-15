import { Link, useParams } from 'react-router';
import { Alert } from '../../../components/ui/Alert';
import { PageTitle } from '../../../components/ui/PageTitle';
import { PageSpinner } from '../../../components/ui/Spinner';
import { ArrowLeftIcon, WhatsAppIcon } from '../../../components/ui/icons';
import { formatPhone } from '../../../lib/format';
import { formatMoney } from '../../../lib/money';
import { AdminHeader } from '../AdminLayout';
import { useCustomerHistory } from '../use-admin';
import { formatDay } from './period';

/** /admin/clientes/historico/:kind/:id — tudo o que a cliente já comprou (site + por fora). */
export function CustomerHistoryPage() {
  const params = useParams();
  const kind = params.kind === 'site' ? 'site' : 'store';
  const history = useCustomerHistory({ kind, id: params.id ?? '' });
  const back = kind === 'store' ? '/admin/clientes?tipo=minhas' : '/admin/clientes';

  return (
    <>
      <PageTitle title="Compras da cliente · Painel admin" />
      <Link
        to={back}
        className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"
      >
        <ArrowLeftIcon className="size-4" /> Clientes
      </Link>

      {history.isPending ? (
        <PageSpinner />
      ) : history.isError ? (
        <Alert>{history.error.message || 'Não foi possível carregar a cliente.'}</Alert>
      ) : (
        <>
          <AdminHeader
            title={history.data.name}
            description={kind === 'site' ? 'Cliente cadastrada no site' : 'Cadastrada por você'}
          />
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-700">
              {history.data.phone && (
                <a
                  href={`https://wa.me/55${history.data.phone}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                >
                  <WhatsAppIcon className="size-4" /> {formatPhone(history.data.phone)}
                </a>
              )}
              {history.data.instagram && <span>@{history.data.instagram}</span>}
              {history.data.email && <span className="break-all">{history.data.email}</span>}
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Tile label="Total gasto" value={formatMoney(history.data.totalSpentCents)} />
              <Tile label="Compras" value={String(history.data.salesCount)} />
              <Tile label="Ticket médio" value={formatMoney(history.data.averageTicketCents)} />
              <Tile
                label="Última compra"
                value={history.data.lastPurchaseOn ? formatDay(history.data.lastPurchaseOn) : '—'}
              />
            </div>

            {history.data.favoriteProducts.length > 0 && (
              <section className="rounded-2xl border border-brand-100 bg-white p-4 sm:p-6">
                <h3 className="mb-3 font-bold text-stone-900">O que ela mais compra</h3>
                <ul className="flex flex-wrap gap-2">
                  {history.data.favoriteProducts.map((p) => (
                    <li
                      key={p.name}
                      className="rounded-full bg-brand-50 px-3 py-1 text-sm text-stone-800"
                    >
                      {p.name} <span className="text-stone-500">· {p.quantity}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="rounded-2xl border border-brand-100 bg-white p-4 sm:p-6">
              <h3 className="mb-3 font-bold text-stone-900">Histórico de compras</h3>
              {history.data.purchases.length === 0 ? (
                <p className="text-sm text-stone-600">Nenhuma compra ainda.</p>
              ) : (
                <ul className="divide-y divide-stone-100">
                  {history.data.purchases.map((p) => (
                    <li
                      key={`${p.type}-${p.number}`}
                      className="flex items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div>
                        {p.type === 'site' ? (
                          <Link
                            to={`/admin/pedidos/${p.number}`}
                            className="font-semibold text-brand-700 hover:underline"
                          >
                            Pedido #{p.number}
                          </Link>
                        ) : (
                          <span className="font-semibold text-stone-900">Venda nº {p.number}</span>
                        )}
                        <p className="text-stone-500">
                          {formatDay(p.date)} · {p.detail} · {p.itemsCount}{' '}
                          {p.itemsCount === 1 ? 'peça' : 'peças'}
                        </p>
                      </div>
                      <span className="font-semibold tabular-nums">
                        {formatMoney(p.totalCents)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-brand-100 bg-white p-4">
      <p className="text-sm text-stone-600">{label}</p>
      <p className="mt-1 text-xl font-bold text-stone-900 tabular-nums">{value}</p>
    </div>
  );
}

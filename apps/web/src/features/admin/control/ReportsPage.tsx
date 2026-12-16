import type { ReactNode } from 'react';
import { Link } from 'react-router';
import {
  MANUAL_PAYMENT_LABELS,
  REPORT_SOURCES,
  REPORT_SOURCE_LABELS,
  type ReportSource,
  type SalesReport,
} from '@loja/shared';
import { Alert } from '../../../components/ui/Alert';
import { ButtonLink } from '../../../components/ui/Button';
import { PageTitle } from '../../../components/ui/PageTitle';
import { PageSpinner } from '../../../components/ui/Spinner';
import { formatMoney } from '../../../lib/money';
import { AdminHeader } from '../AdminLayout';
import { useSalesReport } from '../use-admin';
import { PeriodFilter, usePeriod } from './PeriodFilter';
import { RankBars, SalesChart } from './SalesChart';
import { formatDay, formatPeriod, percentChange } from './period';

const isSource = (value: string | null): value is ReportSource =>
  REPORT_SOURCES.includes(value as ReportSource);

/** /admin/relatorios — quanto vendeu, o que mais vende, quem mais compra e o caixa. */
export function ReportsPage() {
  const period = usePeriod('mes');
  const sourceParam = period.params.get('origem');
  const source: ReportSource = isSource(sourceParam) ? sourceParam : 'all';
  const report = useSalesReport({ from: period.from, to: period.to, source });

  return (
    <>
      <PageTitle title="Relatórios · Painel admin" />
      <AdminHeader
        title="Relatórios de vendas"
        description="Junta as vendas do site (pedidos pagos) com as vendas que você registra por fora."
      />

      <div className="flex flex-col gap-4">
        <PeriodFilter period={period} />
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Origem">
          <span className="text-sm font-semibold text-stone-600">Mostrar:</span>
          {REPORT_SOURCES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={source === s}
              onClick={() => period.update({ origem: s === 'all' ? null : s })}
              className={`min-h-9 rounded-full px-3 text-sm font-semibold ${
                source === s
                  ? 'bg-stone-800 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              {REPORT_SOURCE_LABELS[s]}
            </button>
          ))}
        </div>
      </div>

      <div className={`mt-6 transition-opacity ${report.isPlaceholderData ? 'opacity-60' : ''}`}>
        {report.isPending ? (
          <PageSpinner />
        ) : report.isError ? (
          <Alert>{report.error.message || 'Não foi possível carregar o relatório.'}</Alert>
        ) : (
          <Report report={report.data} />
        )}
      </div>
    </>
  );
}

function Report({ report }: { report: SalesReport }) {
  const { totals, previous } = report;
  const empty = totals.salesCount === 0;
  const showSite = report.source !== 'manual';
  const showManual = report.source !== 'site';

  return (
    <div className="flex flex-col gap-4">
      {/* Números principais */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Faturamento"
          value={formatMoney(totals.revenueCents)}
          change={percentChange(totals.revenueCents, previous.revenueCents)}
          hint={`Antes: ${formatMoney(previous.revenueCents)}`}
        />
        <Stat
          label="Vendas"
          value={String(totals.salesCount)}
          change={percentChange(totals.salesCount, previous.salesCount)}
          hint={`Antes: ${previous.salesCount}`}
        />
        <Stat
          label="Ticket médio"
          value={formatMoney(totals.averageTicketCents)}
          hint="Por venda"
        />
        <Stat
          label="Peças vendidas"
          value={String(totals.itemsCount)}
          hint={`Antes: ${previous.itemsCount}`}
        />
      </div>
      <p className="-mt-1 text-xs text-stone-500">
        Comparado com o período anterior do mesmo tamanho ({formatPeriod(previous)}). Os valores são
        só das peças (já com desconto): o frete cobrado das clientes vai para quem entrega e não
        entra
        {totals.shippingCents > 0 && <> ({formatMoney(totals.shippingCents)} no período)</>}.
      </p>

      {/* Caixa */}
      <Card
        title="Entrou e saiu"
        action={
          <Link to="/admin/caixa" className="text-sm font-semibold text-brand-700 hover:underline">
            Registrar compra ou gasto
          </Link>
        }
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <Money label="Entrou (vendas)" cents={report.cash.inCents} tone="text-emerald-700" />
          <Money
            label="Saiu"
            cents={report.cash.outCents}
            tone="text-red-700"
            detail={`Mercadoria ${formatMoney(report.cash.purchasesCents)} · Gastos ${formatMoney(report.cash.expensesCents)}`}
          />
          <Money
            label="Saldo"
            cents={report.cash.balanceCents}
            tone={report.cash.balanceCents >= 0 ? 'text-stone-900' : 'text-red-700'}
          />
        </div>
        <p className="mt-3 text-xs text-stone-500">
          Considera todas as vendas do período (site e fora do site), sem o frete, as compras de
          mercadoria e os gastos que você registrou.
        </p>
      </Card>

      {empty ? (
        <div className="rounded-2xl border border-brand-100 bg-white px-4 py-10 text-center">
          <p className="font-semibold text-stone-800">Nenhuma venda neste período.</p>
          <p className="mt-1 text-sm text-stone-600">
            Vendeu pelo Instagram, WhatsApp ou pessoalmente? Registre para entrar no relatório.
          </p>
          <ButtonLink to="/admin/vendas/nova" className="mt-4">
            Registrar venda
          </ButtonLink>
        </div>
      ) : (
        <>
          <Card title="Vendas no período">
            {report.source === 'all' && (
              <div className="mb-4 grid grid-cols-2 gap-3 text-sm">
                <SourceTotal label="Site" totals={report.bySource.site} />
                <SourceTotal label="Fora do site" totals={report.bySource.manual} />
              </div>
            )}
            <SalesChart series={report.series} showSite={showSite} showManual={showManual} />
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Mais vendidos">
              <RankBars
                rows={report.topProducts.map((p) => ({
                  key: p.key,
                  label: p.productId ? (
                    <Link
                      to={`/admin/produtos/${p.productId}`}
                      className="hover:text-brand-700 hover:underline"
                    >
                      {p.name}
                    </Link>
                  ) : (
                    p.name
                  ),
                  detail: formatMoney(p.revenueCents),
                  value: p.quantity,
                  valueLabel: `${p.quantity} ${p.quantity === 1 ? 'peça' : 'peças'}`,
                }))}
              />
            </Card>

            <Card title="Clientes que mais compraram">
              {report.topCustomers.length === 0 ? (
                <p className="text-sm text-stone-600">
                  Nenhuma venda com cliente identificada no período.
                </p>
              ) : (
                <RankBars
                  rows={report.topCustomers.map((c) => ({
                    key: c.key,
                    label:
                      c.kind === 'unknown' || !c.id ? (
                        c.name
                      ) : (
                        <Link
                          to={`/admin/clientes/historico/${c.kind}/${c.id}`}
                          className="hover:text-brand-700 hover:underline"
                        >
                          {c.name}
                        </Link>
                      ),
                    detail: `${c.salesCount} ${c.salesCount === 1 ? 'compra' : 'compras'}`,
                    value: c.totalCents,
                    valueLabel: formatMoney(c.totalCents),
                  }))}
                />
              )}
            </Card>

            <Card title="Por categoria">
              <RankBars
                rows={report.byCategory.map((c) => ({
                  key: c.name,
                  label: c.name,
                  detail: `${c.quantity} ${c.quantity === 1 ? 'peça' : 'peças'}`,
                  value: c.revenueCents,
                  valueLabel: formatMoney(c.revenueCents),
                }))}
              />
            </Card>

            <Card title="Onde vendeu">
              <RankBars
                rows={report.byChannel.map((c) => ({
                  key: c.key,
                  label: c.label,
                  detail: `${c.salesCount} ${c.salesCount === 1 ? 'venda' : 'vendas'}`,
                  value: c.totalCents,
                  valueLabel: formatMoney(c.totalCents),
                }))}
              />
              {report.byPaymentMethod.length > 0 && (
                <div className="mt-5 border-t border-stone-100 pt-4">
                  <h4 className="mb-2 text-sm font-bold text-stone-800">
                    Pagamentos das vendas por fora
                  </h4>
                  <ul className="flex flex-col gap-1 text-sm">
                    {report.byPaymentMethod.map((m) => (
                      <li key={m.method} className="flex justify-between gap-3">
                        <span className="text-stone-700">
                          {MANUAL_PAYMENT_LABELS[m.method]}{' '}
                          <span className="text-stone-500">({m.salesCount})</span>
                        </span>
                        <span className="font-semibold tabular-nums">
                          {formatMoney(m.totalCents)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          </div>
          <p className="text-xs text-stone-500">
            Nos rankings, o valor de cada peça é antes do desconto da venda. Pedidos do site contam
            no dia do pagamento; aguardando pagamento e cancelados ficam de fora. Período:{' '}
            {formatDay(report.from)} a {formatDay(report.to)}.
          </p>
        </>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  change,
  hint,
}: {
  label: string;
  value: string;
  change?: number | null;
  hint?: string;
}) {
  return (
    <div className="rounded-2xl border border-brand-100 bg-white p-4">
      <p className="text-sm font-semibold text-stone-600">{label}</p>
      <p className="mt-1 text-2xl font-bold text-stone-900 tabular-nums">{value}</p>
      <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-stone-500">
        {change !== undefined && change !== null && (
          <span className={`font-semibold ${change >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
            {change >= 0 ? '▲' : '▼'} {Math.abs(change)}%
          </span>
        )}
        {hint}
      </p>
    </div>
  );
}

function Money({
  label,
  cents,
  tone,
  detail,
}: {
  label: string;
  cents: number;
  tone: string;
  detail?: string;
}) {
  return (
    <div className="rounded-xl bg-stone-50 p-3">
      <p className="text-sm text-stone-600">{label}</p>
      <p className={`text-xl font-bold tabular-nums ${tone}`}>{formatMoney(cents)}</p>
      {detail && <p className="mt-0.5 text-xs text-stone-500">{detail}</p>}
    </div>
  );
}

function SourceTotal({ label, totals }: { label: string; totals: SalesReport['totals'] }) {
  return (
    <div className="rounded-xl bg-stone-50 p-3">
      <p className="text-stone-600">{label}</p>
      <p className="font-bold text-stone-900 tabular-nums">{formatMoney(totals.revenueCents)}</p>
      <p className="text-xs text-stone-500">
        {totals.salesCount} {totals.salesCount === 1 ? 'venda' : 'vendas'}
      </p>
    </div>
  );
}

export function Card({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-brand-100 bg-white p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-stone-900">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

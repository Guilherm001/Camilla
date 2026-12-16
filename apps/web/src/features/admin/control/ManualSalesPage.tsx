import { useState } from 'react';
import { Link } from 'react-router';
import { MANUAL_PAYMENT_LABELS, SALE_CHANNEL_LABELS, type ManualSaleView } from '@loja/shared';
import { Alert } from '../../../components/ui/Alert';
import { ButtonLink } from '../../../components/ui/Button';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { PageTitle } from '../../../components/ui/PageTitle';
import { Pagination } from '../../../components/ui/Pagination';
import { PageSpinner } from '../../../components/ui/Spinner';
import { PlusIcon } from '../../../components/ui/icons';
import { formatMoney } from '../../../lib/money';
import { AdminHeader } from '../AdminLayout';
import { useDeleteManualSale, useManualSales } from '../use-admin';
import { PeriodFilter, usePeriod } from './PeriodFilter';
import { formatDay } from './period';

/** /admin/vendas — vendas feitas fora do site. */
export function ManualSalesPage() {
  const period = usePeriod('mes');
  const page = Number(period.params.get('pagina')) || 1;
  const registered = period.params.get('registrada');
  const registeredId = period.params.get('venda');
  const sales = useManualSales({ from: period.from, to: period.to, page });
  const [toDelete, setToDelete] = useState<ManualSaleView | null>(null);
  const remove = useDeleteManualSale();

  return (
    <>
      <PageTitle title="Vendas por fora · Painel admin" />
      <AdminHeader
        title="Vendas por fora"
        description="Vendas do Instagram, WhatsApp, pessoalmente e em feiras. Entram nos relatórios junto com as do site."
        action={
          <ButtonLink to="/admin/vendas/nova">
            <PlusIcon className="size-5" /> Registrar venda
          </ButtonLink>
        }
      />

      {registered && (
        <div className="mb-4">
          <Alert variant="success">
            Venda nº {registered} registrada! As peças do catálogo já saíram do estoque.
            {registeredId && (
              <>
                {' '}
                <Link
                  to={`/admin/comprovante/venda/${registeredId}`}
                  className="font-semibold underline"
                >
                  Enviar comprovante
                </Link>
              </>
            )}
          </Alert>
        </div>
      )}

      <PeriodFilter period={period} />

      <div className={`mt-6 ${sales.isPlaceholderData ? 'opacity-60' : ''}`}>
        {sales.isPending ? (
          <PageSpinner />
        ) : sales.isError ? (
          <Alert>Não foi possível carregar as vendas. Tente novamente.</Alert>
        ) : sales.data.items.length === 0 ? (
          <p className="rounded-2xl border border-brand-100 bg-white px-4 py-10 text-center text-stone-600">
            Nenhuma venda por fora neste período.
          </p>
        ) : (
          <>
            <p className="mb-3 text-sm text-stone-700">
              {sales.data.total} {sales.data.total === 1 ? 'venda' : 'vendas'} ·{' '}
              <strong>{formatMoney(sales.data.sumCents)}</strong> no período
            </p>
            <ul className="flex flex-col gap-3">
              {sales.data.items.map((sale) => (
                <SaleCard
                  key={sale.id}
                  sale={sale}
                  onDelete={() => {
                    remove.reset();
                    setToDelete(sale);
                  }}
                />
              ))}
            </ul>
            <Pagination
              page={sales.data.page}
              totalPages={sales.data.totalPages}
              onChange={(next) => period.update({ pagina: String(next) })}
            />
          </>
        )}
      </div>

      <ConfirmDialog
        open={toDelete !== null}
        title={`Excluir a venda nº ${toDelete?.number}?`}
        confirmLabel="Excluir venda"
        danger
        isLoading={remove.isPending}
        onConfirm={() =>
          toDelete && remove.mutate(toDelete.id, { onSuccess: () => setToDelete(null) })
        }
        onCancel={() => setToDelete(null)}
      >
        {remove.error ? (
          <Alert>{remove.error.message}</Alert>
        ) : (
          'Ela sai dos relatórios e as peças do catálogo voltam para o estoque.'
        )}
      </ConfirmDialog>
    </>
  );
}

function SaleCard({ sale, onDelete }: { sale: ManualSaleView; onDelete: () => void }) {
  const pieces = sale.items.reduce((sum, item) => sum + item.quantity, 0);
  const customerLink =
    sale.customer && `/admin/clientes/historico/${sale.customer.kind}/${sale.customer.id}`;

  return (
    <li className="rounded-2xl border border-brand-100 bg-white">
      <details className="group">
        <summary className="flex cursor-pointer list-none flex-col gap-1 p-4 [&::-webkit-details-marker]:hidden">
          <div className="flex items-start justify-between gap-3">
            <p className="font-semibold text-stone-900">
              Venda nº {sale.number}
              <span className="ml-2 text-sm font-normal text-stone-500">
                {formatDay(sale.soldOn)}
              </span>
            </p>
            <p className="font-bold text-stone-900 tabular-nums">{formatMoney(sale.totalCents)}</p>
          </div>
          <p className="text-sm text-stone-600">
            {sale.customerName ?? 'Venda avulsa'} · {SALE_CHANNEL_LABELS[sale.channel]} ·{' '}
            {MANUAL_PAYMENT_LABELS[sale.paymentMethod]}
          </p>
          <p className="text-sm text-stone-500">
            {pieces} {pieces === 1 ? 'peça' : 'peças'}:{' '}
            {sale.items.map((item) => item.productName).join(', ')}
          </p>
          <span className="text-sm font-semibold text-brand-700 group-open:hidden">
            Ver detalhes
          </span>
        </summary>

        <div className="flex flex-col gap-3 border-t border-stone-100 p-4 text-sm">
          <ul className="flex flex-col gap-1">
            {sale.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-3">
                <span className="text-stone-700">
                  {item.quantity}× {item.productName}
                  {item.variantLabel && (
                    <span className="text-stone-500"> · {item.variantLabel}</span>
                  )}
                  {!item.variantId && !item.productId && (
                    <span className="text-stone-400"> (fora do catálogo)</span>
                  )}
                </span>
                <span className="tabular-nums">{formatMoney(item.totalCents)}</span>
              </li>
            ))}
          </ul>
          {(sale.discountCents > 0 || sale.shippingCents > 0) && (
            <div className="border-t border-stone-100 pt-2 text-stone-600">
              {sale.discountCents > 0 && <p>Desconto: −{formatMoney(sale.discountCents)}</p>}
              {sale.shippingCents > 0 && <p>Entrega: {formatMoney(sale.shippingCents)}</p>}
            </div>
          )}
          {sale.notes && <p className="text-stone-600 italic">{sale.notes}</p>}
          <div className="-ml-3 flex flex-wrap gap-1 font-semibold">
            {customerLink && (
              <Link
                to={customerLink}
                className="rounded-full px-3 py-1.5 text-brand-700 hover:bg-brand-50"
              >
                Compras desta cliente
              </Link>
            )}
            <Link
              to={`/admin/comprovante/venda/${sale.id}`}
              className="rounded-full px-3 py-1.5 text-brand-700 hover:bg-brand-50"
            >
              Comprovante
            </Link>
            <button
              type="button"
              onClick={onDelete}
              className="rounded-full px-3 py-1.5 text-red-700 hover:bg-red-50"
            >
              Excluir venda
            </button>
          </div>
        </div>
      </details>
    </li>
  );
}

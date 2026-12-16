import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  MANUAL_PAYMENT_LABELS,
  MANUAL_PAYMENT_METHODS,
  SALE_CHANNELS,
  SALE_CHANNEL_LABELS,
} from '@loja/shared';
import { ApiRequestError } from '../../../api/client';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { PageTitle } from '../../../components/ui/PageTitle';
import { TextAreaField } from '../../../components/ui/TextAreaField';
import { TextField } from '../../../components/ui/TextField';
import { ArrowLeftIcon } from '../../../components/ui/icons';
import { formatMoney } from '../../../lib/money';
import { AdminHeader } from '../AdminLayout';
import { useCreateManualSale } from '../use-admin';
import { CustomerPicker } from './CustomerPicker';
import { ItemPicker } from './ItemPicker';
import { LinesEditor } from './LinesEditor';
import { todayInBrazil } from './period';
import {
  catalogLine,
  freeLine,
  saleTotals,
  toSaleInput,
  type FormErrors,
  type SaleFormValues,
} from './sale-form';
import { ChoiceChips } from './ChoiceChips';

const emptyErrors: FormErrors = { fields: {}, lines: {} };

/** /admin/vendas/nova — registrar uma venda feita fora do site. */
export function ManualSaleFormPage() {
  const navigate = useNavigate();
  const create = useCreateManualSale();
  const [values, setValues] = useState<SaleFormValues>(() => ({
    customer: null,
    channel: '',
    paymentMethod: '',
    soldOn: todayInBrazil(),
    lines: [],
    discount: '',
    shipping: '',
    notes: '',
  }));
  const [errors, setErrors] = useState<FormErrors>(emptyErrors);
  const totals = saleTotals(values);

  function change<K extends keyof SaleFormValues>(key: K, value: SaleFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, fields: { ...current.fields, [key]: '' } }));
  }

  function submit() {
    const result = toSaleInput(values);
    if ('errors' in result) {
      setErrors(result.errors);
      return;
    }
    setErrors(emptyErrors);
    create.mutate(result.input, {
      onSuccess: (sale) => navigate(`/admin/vendas?registrada=${sale.number}&venda=${sale.id}`),
    });
  }

  const serverFields = create.error instanceof ApiRequestError ? create.error.fields : undefined;

  return (
    <>
      <PageTitle title="Registrar venda · Painel admin" />
      <Link
        to="/admin/vendas"
        className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"
      >
        <ArrowLeftIcon className="size-4" /> Vendas por fora
      </Link>
      <AdminHeader
        title="Registrar venda"
        description="Para vendas pelo Instagram, WhatsApp, pessoalmente ou em feiras. As peças do catálogo saem do estoque."
      />

      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Section title="1. Peças vendidas">
          {values.lines.length > 0 && (
            <LinesEditor
              lines={values.lines}
              errors={errors.lines}
              priceLabel="Preço"
              checkStock
              onChange={(lines) => change('lines', lines)}
            />
          )}
          {errors.fields.lines && <p className="text-sm text-red-700">{errors.fields.lines}</p>}
          <ItemPicker onPick={(item) => change('lines', [...values.lines, catalogLine(item)])} />
          <div>
            <Button variant="ghost" onClick={() => change('lines', [...values.lines, freeLine()])}>
              + Item fora do catálogo
            </Button>
          </div>
        </Section>

        <Section title="2. Cliente">
          <CustomerPicker value={values.customer} onChange={(c) => change('customer', c)} />
        </Section>

        <Section title="3. Como foi a venda">
          <ChoiceChips
            label="Onde vendeu"
            options={SALE_CHANNELS.map((c) => ({ value: c, label: SALE_CHANNEL_LABELS[c] }))}
            value={values.channel}
            error={errors.fields.channel}
            onChange={(v) => change('channel', v)}
          />
          <ChoiceChips
            label="Como recebeu"
            options={MANUAL_PAYMENT_METHODS.map((m) => ({
              value: m,
              label: MANUAL_PAYMENT_LABELS[m],
            }))}
            value={values.paymentMethod}
            error={errors.fields.paymentMethod}
            onChange={(v) => change('paymentMethod', v)}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField
              label="Data da venda"
              type="date"
              max={todayInBrazil()}
              value={values.soldOn}
              error={errors.fields.soldOn}
              onChange={(e) => change('soldOn', e.target.value)}
            />
            <TextField
              label="Desconto (R$)"
              inputMode="decimal"
              placeholder="0,00"
              value={values.discount}
              error={errors.fields.discount}
              onChange={(e) => change('discount', e.target.value)}
            />
            <TextField
              label="Entrega cobrada (R$)"
              inputMode="decimal"
              placeholder="0,00"
              value={values.shipping}
              error={errors.fields.shipping}
              onChange={(e) => change('shipping', e.target.value)}
            />
          </div>
          <TextAreaField
            label="Observação (opcional)"
            rows={2}
            maxLength={500}
            value={values.notes}
            onChange={(e) => change('notes', e.target.value)}
          />
        </Section>

        <div className="sticky bottom-0 -mx-4 flex flex-col gap-3 border-t border-brand-100 bg-white/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:rounded-2xl sm:border sm:p-5">
          {(errors.general || create.error) && (
            <Alert>
              {errors.general ??
                (serverFields ? 'Confira os campos destacados.' : create.error?.message)}
            </Alert>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-stone-600">
              {totals.discountCents > 0 || totals.shippingCents > 0 ? (
                <p>
                  Peças {formatMoney(totals.subtotalCents)}
                  {totals.discountCents > 0 && ` − desconto ${formatMoney(totals.discountCents)}`}
                  {totals.shippingCents > 0 && ` + entrega ${formatMoney(totals.shippingCents)}`}
                </p>
              ) : null}
              <p className="text-lg font-bold text-stone-900">
                Total {formatMoney(totals.totalCents)}
              </p>
            </div>
            <Button type="submit" isLoading={create.isPending}>
              Salvar venda
            </Button>
          </div>
        </div>
      </form>
    </>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-brand-100 bg-white p-4 sm:p-6">
      <h3 className="font-bold text-stone-900">{title}</h3>
      {children}
    </section>
  );
}

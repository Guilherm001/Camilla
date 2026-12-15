import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { PageTitle } from '../../../components/ui/PageTitle';
import { TextField } from '../../../components/ui/TextField';
import { ArrowLeftIcon } from '../../../components/ui/icons';
import { formatMoney } from '../../../lib/money';
import { AdminHeader } from '../AdminLayout';
import { useCreatePurchase } from '../use-admin';
import { ItemPicker } from './ItemPicker';
import { LinesEditor } from './LinesEditor';
import { Section } from './ManualSaleFormPage';
import { todayInBrazil } from './period';
import {
  catalogLine,
  purchaseTotal,
  toPurchaseInput,
  type FormErrors,
  type PurchaseFormValues,
} from './sale-form';

const emptyErrors: FormErrors = { fields: {}, lines: {} };

/** /admin/caixa/compra-nova — registrar compra de mercadoria (as peças entram no estoque). */
export function PurchaseFormPage() {
  const navigate = useNavigate();
  const create = useCreatePurchase();
  const [values, setValues] = useState<PurchaseFormValues>(() => ({
    supplier: '',
    purchasedOn: todayInBrazil(),
    lines: [],
    extra: '',
    notes: '',
  }));
  const [errors, setErrors] = useState<FormErrors>(emptyErrors);

  function change<K extends keyof PurchaseFormValues>(key: K, value: PurchaseFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function submit() {
    const result = toPurchaseInput(values);
    if ('errors' in result) {
      setErrors(result.errors);
      return;
    }
    setErrors(emptyErrors);
    create.mutate(result.input, { onSuccess: () => navigate('/admin/caixa?registrada=1') });
  }

  return (
    <>
      <PageTitle title="Registrar compra · Painel admin" />
      <Link
        to="/admin/caixa"
        className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"
      >
        <ArrowLeftIcon className="size-4" /> Compras e gastos
      </Link>
      <AdminHeader
        title="Registrar compra de mercadoria"
        description="Escolha as peças que chegaram, a quantidade e quanto pagou em cada uma. O estoque aumenta ao salvar."
      />

      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Section title="1. Peças que chegaram">
          {values.lines.length > 0 && (
            <LinesEditor
              lines={values.lines}
              errors={errors.lines}
              priceLabel="Custo de cada"
              checkStock={false}
              onChange={(lines) => change('lines', lines)}
            />
          )}
          {errors.fields.lines && <p className="text-sm text-red-700">{errors.fields.lines}</p>}
          <ItemPicker
            onPick={(item) =>
              change('lines', [...values.lines, catalogLine({ ...item, priceCents: null })])
            }
          />
          <p className="text-xs text-stone-500">
            Peça nova? Cadastre primeiro em Produtos (com estoque 0) e depois registre a compra.
          </p>
        </Section>

        <Section title="2. Dados da compra">
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField
              label="Fornecedor (opcional)"
              placeholder="Ex.: Atacado 25 de Março"
              maxLength={100}
              value={values.supplier}
              onChange={(e) => change('supplier', e.target.value)}
            />
            <TextField
              label="Data"
              type="date"
              max={todayInBrazil()}
              value={values.purchasedOn}
              error={errors.fields.purchasedOn}
              onChange={(e) => change('purchasedOn', e.target.value)}
            />
            <TextField
              label="Frete / taxas (R$)"
              inputMode="decimal"
              placeholder="0,00"
              value={values.extra}
              error={errors.fields.extra}
              onChange={(e) => change('extra', e.target.value)}
            />
          </div>
          <TextField
            label="Observação (opcional)"
            maxLength={500}
            value={values.notes}
            onChange={(e) => change('notes', e.target.value)}
          />
        </Section>

        <div className="sticky bottom-0 -mx-4 flex flex-col gap-3 border-t border-brand-100 bg-white/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:rounded-2xl sm:border sm:p-5">
          {(errors.general || create.error) && (
            <Alert>{errors.general ?? create.error?.message}</Alert>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-lg font-bold text-stone-900">
              Total {formatMoney(purchaseTotal(values))}
            </p>
            <Button type="submit" isLoading={create.isPending}>
              Salvar compra
            </Button>
          </div>
        </div>
      </form>
    </>
  );
}

import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { MAX_COUPON_PERCENT, type AdminCoupon } from '@loja/shared';
import { ApiRequestError } from '../../../api/client';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { CheckboxField } from '../../../components/ui/CheckboxField';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { PageTitle } from '../../../components/ui/PageTitle';
import { SelectField } from '../../../components/ui/SelectField';
import { PageSpinner } from '../../../components/ui/Spinner';
import { TextField } from '../../../components/ui/TextField';
import { AdminHeader } from '../AdminLayout';
import { useAdminCoupons, useDeleteCoupon, useSaveCoupon } from '../use-admin';
import {
  couponFieldMap,
  couponStatus,
  couponSummary,
  toCouponForm,
  toCouponInput,
  type CouponFormValues,
} from './coupon-form';

const TYPE_OPTIONS = [
  { value: 'PERCENT', label: 'Porcentagem (%)' },
  { value: 'FIXED', label: 'Valor fixo (R$)' },
];

const TONES = {
  green: 'bg-emerald-50 text-emerald-700',
  gray: 'bg-stone-100 text-stone-600',
  amber: 'bg-amber-50 text-amber-800',
};

/** /admin/cupons */
export function CouponsPage() {
  const coupons = useAdminCoupons();
  // Cupom sendo editado no formulário (null = criando um novo)
  const [editing, setEditing] = useState<AdminCoupon | null>(null);
  const [toDelete, setToDelete] = useState<AdminCoupon | null>(null);
  const deleteCoupon = useDeleteCoupon();

  return (
    <>
      <PageTitle title="Cupons · Painel admin" />
      <AdminHeader
        title="Cupons de desconto"
        description="A cliente digita o código ao finalizar a compra. O desconto vale sobre as peças, não sobre o frete."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr] lg:items-start">
        <section className="rounded-2xl border border-brand-100 bg-white p-5 sm:p-6">
          <h3 className="font-bold text-stone-900">
            {editing ? `Editar ${editing.code}` : 'Novo cupom'}
          </h3>
          <div className="mt-4">
            <CouponForm
              key={editing?.id ?? 'novo'}
              coupon={editing ?? undefined}
              onDone={() => setEditing(null)}
            />
          </div>
        </section>

        <section className="rounded-2xl border border-brand-100 bg-white p-5 sm:p-6">
          <h3 className="font-bold text-stone-900">Cupons cadastrados</h3>
          <div className="mt-4">
            {coupons.isPending ? (
              <PageSpinner />
            ) : coupons.isError ? (
              <Alert>Não foi possível carregar os cupons. Tente novamente.</Alert>
            ) : coupons.data.length === 0 ? (
              <p className="rounded-xl bg-brand-50 px-4 py-6 text-center text-sm text-stone-600">
                Nenhum cupom ainda. Que tal um “PRIMEIRACOMPRA10”?
              </p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {coupons.data.map((coupon) => (
                  <CouponRow
                    key={coupon.id}
                    coupon={coupon}
                    onEdit={() => {
                      setEditing(coupon);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onDelete={() => {
                      deleteCoupon.reset();
                      setToDelete(coupon);
                    }}
                  />
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={toDelete !== null}
        title={`Excluir o cupom ${toDelete?.code}?`}
        confirmLabel="Excluir"
        danger
        isLoading={deleteCoupon.isPending}
        onConfirm={() =>
          toDelete &&
          deleteCoupon.mutate(toDelete.id, {
            onSuccess: () => {
              if (editing?.id === toDelete.id) setEditing(null);
              setToDelete(null);
            },
          })
        }
        onCancel={() => setToDelete(null)}
      >
        {deleteCoupon.error ? (
          <Alert>{deleteCoupon.error.message}</Alert>
        ) : (
          'O código deixa de funcionar na hora. Essa ação não pode ser desfeita.'
        )}
      </ConfirmDialog>
    </>
  );
}

function CouponRow({
  coupon,
  onEdit,
  onDelete,
}: {
  coupon: AdminCoupon;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const toggle = useSaveCoupon();
  const status = couponStatus(coupon);
  const used = coupon.usedCount > 0;
  const { id, usedCount: _u, createdAt: _c, ...input } = coupon;

  return (
    <li className="flex flex-col gap-2 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-base font-bold tracking-wide text-stone-900">
            {coupon.code}
          </span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${TONES[status.tone]}`}>
            {status.label}
          </span>
        </p>
        <p className="text-sm font-semibold text-stone-700">
          {coupon.maxUses !== null
            ? `${coupon.usedCount} de ${coupon.maxUses} usos`
            : `${coupon.usedCount} ${coupon.usedCount === 1 ? 'uso' : 'usos'}`}
        </p>
      </div>
      <p className="text-sm text-stone-600">{couponSummary(coupon)}</p>
      {coupon.note && <p className="text-sm text-stone-500 italic">{coupon.note}</p>}
      {toggle.error && <p className="text-sm text-red-700">{toggle.error.message}</p>}
      <div className="-ml-3 flex flex-wrap gap-1 text-sm font-semibold">
        <button
          type="button"
          className="rounded-full px-3 py-1.5 text-brand-700 hover:bg-brand-50"
          onClick={onEdit}
        >
          Editar
        </button>
        <button
          type="button"
          className="rounded-full px-3 py-1.5 text-brand-700 hover:bg-brand-50 disabled:opacity-50"
          disabled={toggle.isPending}
          onClick={() => toggle.mutate({ id, ...input, isActive: !coupon.isActive })}
        >
          {coupon.isActive ? 'Desativar' : 'Ativar'}
        </button>
        <button
          type="button"
          className="rounded-full px-3 py-1.5 text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:text-stone-300 disabled:hover:bg-transparent"
          onClick={onDelete}
          disabled={used}
          title={used ? 'Já foi usado em pedidos: desative em vez de excluir' : undefined}
        >
          Excluir
        </button>
      </div>
    </li>
  );
}

function CouponForm({ coupon, onDone }: { coupon?: AdminCoupon; onDone: () => void }) {
  const save = useSaveCoupon();
  const [saved, setSaved] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    control,
    formState: { errors },
  } = useForm<CouponFormValues>({ defaultValues: toCouponForm(coupon) });
  const type = useWatch({ control, name: 'type' });

  const onSubmit = handleSubmit((values) => {
    setSaved(false);
    save.mutate(
      { ...toCouponInput(values), id: coupon?.id },
      {
        onSuccess: () => {
          reset(toCouponForm());
          setSaved(true);
          onDone();
        },
        onError: (error) => {
          if (error instanceof ApiRequestError && error.fields) {
            for (const [field, messages] of Object.entries(error.fields)) {
              const formField = couponFieldMap[field];
              if (formField && messages[0]) setError(formField, { message: messages[0] });
            }
            setError('root.server', { message: 'Confira os campos destacados.' });
          } else {
            setError('root.server', { message: error.message });
          }
        },
      },
    );
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {errors.root?.server && <Alert>{errors.root.server.message}</Alert>}
      {saved && !coupon && <Alert variant="success">Cupom salvo.</Alert>}

      <TextField
        label="Código"
        placeholder="Ex.: NATAL10"
        hint="É o que a cliente digita. Letras sem acento, números, - ou _."
        autoCapitalize="characters"
        className="[&_input]:font-mono [&_input]:uppercase"
        error={errors.code?.message}
        {...register('code')}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Tipo de desconto"
          placeholder={null}
          options={TYPE_OPTIONS}
          error={errors.type?.message}
          {...register('type')}
        />
        <TextField
          label={type === 'PERCENT' ? 'Desconto (%)' : 'Desconto (R$)'}
          inputMode={type === 'PERCENT' ? 'numeric' : 'decimal'}
          placeholder={type === 'PERCENT' ? '10' : '15,00'}
          hint={type === 'PERCENT' ? `De 1 a ${MAX_COUPON_PERCENT}%` : undefined}
          error={errors.value?.message}
          {...register('value')}
        />
      </div>

      <details
        className="group rounded-xl border border-stone-200 px-4 py-3"
        open={Boolean(coupon)}
      >
        <summary className="cursor-pointer text-sm font-semibold text-stone-800">
          Regras (opcional): compra mínima, datas e limite
        </summary>
        <div className="mt-4 flex flex-col gap-4">
          <TextField
            label="Compra mínima em peças (R$)"
            inputMode="decimal"
            placeholder="Sem mínimo"
            error={errors.minSubtotal?.message}
            {...register('minSubtotal')}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Começa em"
              type="date"
              error={errors.startsOn?.message}
              {...register('startsOn')}
            />
            <TextField
              label="Termina em"
              type="date"
              hint="Vale até 23:59 deste dia"
              error={errors.endsOn?.message}
              {...register('endsOn')}
            />
          </div>
          <TextField
            label="Limite de usos no total"
            inputMode="numeric"
            placeholder="Sem limite"
            hint="Ex.: 50 para “os 50 primeiros pedidos”. Pedidos cancelados não contam."
            error={errors.maxUses?.message}
            {...register('maxUses')}
          />
          <CheckboxField
            label="Cada cliente usa uma vez só"
            description="Recomendado para cupons de primeira compra e de campanha."
            {...register('onePerCustomer')}
          />
        </div>
      </details>

      <TextField
        label="Anotação (só a loja vê)"
        placeholder="Ex.: Influenciadora Ana"
        error={errors.note?.message}
        {...register('note')}
      />
      <CheckboxField
        label="Ativo"
        description="Desmarcado, o código não funciona."
        {...register('isActive')}
      />

      <div className="flex flex-wrap gap-2">
        <Button type="submit" isLoading={save.isPending}>
          {coupon ? 'Salvar alterações' : 'Criar cupom'}
        </Button>
        {coupon && (
          <Button variant="ghost" onClick={onDone}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  );
}

import { useState, type ReactNode } from 'react';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABELS,
  type ExpenseCategory,
  type ExpenseView,
  type PurchaseView,
} from '@loja/shared';
import { ApiRequestError } from '../../../api/client';
import { Alert } from '../../../components/ui/Alert';
import { Button, ButtonLink } from '../../../components/ui/Button';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { PageTitle } from '../../../components/ui/PageTitle';
import { Pagination } from '../../../components/ui/Pagination';
import { PageSpinner } from '../../../components/ui/Spinner';
import { TextField } from '../../../components/ui/TextField';
import { PlusIcon } from '../../../components/ui/icons';
import { centsToInput, formatMoney, parseMoney } from '../../../lib/money';
import { AdminHeader } from '../AdminLayout';
import {
  useDeleteExpense,
  useDeletePurchase,
  useExpenses,
  usePurchases,
  useSaveExpense,
} from '../use-admin';
import { ChoiceChips } from './ChoiceChips';
import { PeriodFilter, usePeriod, type PeriodState } from './PeriodFilter';
import { formatDay, todayInBrazil } from './period';

type Tab = 'compras' | 'gastos';

/** /admin/caixa — compras de mercadoria (entrada de peças) e outros gastos da loja. */
export function CashPage() {
  const period = usePeriod('mes');
  const tab: Tab = period.params.get('aba') === 'gastos' ? 'gastos' : 'compras';

  return (
    <>
      <PageTitle title="Compras e gastos · Painel admin" />
      <AdminHeader
        title="Compras e gastos"
        description="O que sai do caixa: mercadoria que você comprou (as peças entram no estoque) e outros gastos da loja."
      />

      <div className="mb-5 flex gap-2" role="tablist" aria-label="Tipo">
        {(
          [
            ['compras', 'Compras de mercadoria'],
            ['gastos', 'Outros gastos'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => period.update({ aba: id === 'compras' ? null : id })}
            className={`min-h-11 flex-1 rounded-full border px-4 text-sm font-semibold sm:flex-none ${
              tab === id
                ? 'border-stone-800 bg-stone-800 text-white'
                : 'border-stone-300 bg-white text-stone-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'compras' ? <Purchases period={period} /> : <Expenses period={period} />}
    </>
  );
}

// ---------------------------------------------------------------------------
// Compras de mercadoria
// ---------------------------------------------------------------------------

function Purchases({ period }: { period: PeriodState }) {
  const page = Number(period.params.get('pagina')) || 1;
  const purchases = usePurchases({ from: period.from, to: period.to, page });
  const [toDelete, setToDelete] = useState<PurchaseView | null>(null);
  const remove = useDeletePurchase();
  const registered = period.params.get('registrada');

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-stone-600">
          Comprou peças para revender? Registre aqui: o estoque aumenta sozinho.
        </p>
        <ButtonLink to="/admin/caixa/compra-nova">
          <PlusIcon className="size-5" /> Registrar compra
        </ButtonLink>
      </div>
      {registered && (
        <div className="mb-4">
          <Alert variant="success">Compra registrada! As peças já entraram no estoque.</Alert>
        </div>
      )}
      <PeriodFilter period={period} />

      <div className={`mt-6 ${purchases.isPlaceholderData ? 'opacity-60' : ''}`}>
        {purchases.isPending ? (
          <PageSpinner />
        ) : purchases.isError ? (
          <Alert>Não foi possível carregar as compras.</Alert>
        ) : purchases.data.items.length === 0 ? (
          <Empty>Nenhuma compra de mercadoria neste período.</Empty>
        ) : (
          <>
            <Sum count={purchases.data.total} cents={purchases.data.sumCents} word="compra" />
            <ul className="flex flex-col gap-3">
              {purchases.data.items.map((purchase) => {
                const pieces = purchase.items.reduce((n, i) => n + i.quantity, 0);
                return (
                  <li key={purchase.id} className="rounded-2xl border border-brand-100 bg-white">
                    <details className="group">
                      <summary className="flex cursor-pointer list-none flex-col gap-1 p-4 [&::-webkit-details-marker]:hidden">
                        <div className="flex items-start justify-between gap-3">
                          <p className="font-semibold text-stone-900">
                            {purchase.supplier ?? 'Compra de mercadoria'}
                            <span className="ml-2 text-sm font-normal text-stone-500">
                              {formatDay(purchase.purchasedOn)}
                            </span>
                          </p>
                          <p className="font-bold text-stone-900 tabular-nums">
                            {formatMoney(purchase.totalCents)}
                          </p>
                        </div>
                        <p className="text-sm text-stone-500">
                          {pieces} {pieces === 1 ? 'peça' : 'peças'}:{' '}
                          {purchase.items.map((i) => i.productName).join(', ')}
                        </p>
                        <span className="text-sm font-semibold text-brand-700 group-open:hidden">
                          Ver detalhes
                        </span>
                      </summary>
                      <div className="flex flex-col gap-3 border-t border-stone-100 p-4 text-sm">
                        <ul className="flex flex-col gap-1">
                          {purchase.items.map((item) => (
                            <li key={item.id} className="flex justify-between gap-3">
                              <span className="text-stone-700">
                                {item.quantity}× {item.productName}
                                {item.variantLabel && (
                                  <span className="text-stone-500"> · {item.variantLabel}</span>
                                )}
                                <span className="text-stone-500">
                                  {' '}
                                  ({formatMoney(item.unitCostCents)} cada)
                                </span>
                              </span>
                              <span className="tabular-nums">{formatMoney(item.totalCents)}</span>
                            </li>
                          ))}
                        </ul>
                        {purchase.extraCents > 0 && (
                          <p className="text-stone-600">
                            Frete/taxas: {formatMoney(purchase.extraCents)}
                          </p>
                        )}
                        {purchase.notes && (
                          <p className="text-stone-600 italic">{purchase.notes}</p>
                        )}
                        <div className="-ml-3">
                          <button
                            type="button"
                            onClick={() => {
                              remove.reset();
                              setToDelete(purchase);
                            }}
                            className="rounded-full px-3 py-1.5 font-semibold text-red-700 hover:bg-red-50"
                          >
                            Excluir compra
                          </button>
                        </div>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
            <Pagination
              page={purchases.data.page}
              totalPages={purchases.data.totalPages}
              onChange={(next) => period.update({ pagina: String(next) })}
            />
          </>
        )}
      </div>

      <ConfirmDialog
        open={toDelete !== null}
        title="Excluir esta compra?"
        confirmLabel="Excluir compra"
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
          'As peças desta compra saem do estoque de novo e o valor sai do relatório.'
        )}
      </ConfirmDialog>
    </>
  );
}

// ---------------------------------------------------------------------------
// Outros gastos
// ---------------------------------------------------------------------------

function Expenses({ period }: { period: PeriodState }) {
  const page = Number(period.params.get('pagina')) || 1;
  const expenses = useExpenses({ from: period.from, to: period.to, page });
  const [editing, setEditing] = useState<ExpenseView | null>(null);
  const [toDelete, setToDelete] = useState<ExpenseView | null>(null);
  const remove = useDeleteExpense();

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr] lg:items-start">
      <section className="rounded-2xl border border-brand-100 bg-white p-4 sm:p-6">
        <h3 className="mb-4 font-bold text-stone-900">
          {editing ? 'Editar gasto' : 'Registrar gasto'}
        </h3>
        <ExpenseForm
          key={editing?.id ?? 'novo'}
          expense={editing}
          onDone={() => setEditing(null)}
        />
      </section>

      <section>
        <PeriodFilter period={period} />
        <div className={`mt-4 ${expenses.isPlaceholderData ? 'opacity-60' : ''}`}>
          {expenses.isPending ? (
            <PageSpinner />
          ) : expenses.isError ? (
            <Alert>Não foi possível carregar os gastos.</Alert>
          ) : expenses.data.items.length === 0 ? (
            <Empty>Nenhum gasto neste período.</Empty>
          ) : (
            <>
              <Sum count={expenses.data.total} cents={expenses.data.sumCents} word="gasto" />
              <ul className="divide-y divide-stone-100 rounded-2xl border border-brand-100 bg-white">
                {expenses.data.items.map((expense) => (
                  <li key={expense.id} className="flex flex-col gap-1 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-semibold text-stone-900">{expense.description}</p>
                      <p className="font-bold text-stone-900 tabular-nums">
                        {formatMoney(expense.amountCents)}
                      </p>
                    </div>
                    <p className="text-sm text-stone-500">
                      {formatDay(expense.spentOn)} · {EXPENSE_CATEGORY_LABELS[expense.category]}
                    </p>
                    {expense.notes && (
                      <p className="text-sm text-stone-600 italic">{expense.notes}</p>
                    )}
                    <div className="-ml-3 flex gap-1 text-sm font-semibold">
                      <button
                        type="button"
                        className="rounded-full px-3 py-1.5 text-brand-700 hover:bg-brand-50"
                        onClick={() => {
                          setEditing(expense);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="rounded-full px-3 py-1.5 text-red-700 hover:bg-red-50"
                        onClick={() => {
                          remove.reset();
                          setToDelete(expense);
                        }}
                      >
                        Excluir
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              <Pagination
                page={expenses.data.page}
                totalPages={expenses.data.totalPages}
                onChange={(next) => period.update({ pagina: String(next) })}
              />
            </>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={toDelete !== null}
        title={`Excluir “${toDelete?.description}”?`}
        confirmLabel="Excluir"
        danger
        isLoading={remove.isPending}
        onConfirm={() =>
          toDelete &&
          remove.mutate(toDelete.id, {
            onSuccess: () => {
              if (editing?.id === toDelete.id) setEditing(null);
              setToDelete(null);
            },
          })
        }
        onCancel={() => setToDelete(null)}
      >
        {remove.error ? <Alert>{remove.error.message}</Alert> : 'O valor sai do relatório.'}
      </ConfirmDialog>
    </div>
  );
}

function ExpenseForm({ expense, onDone }: { expense: ExpenseView | null; onDone: () => void }) {
  const save = useSaveExpense();
  const [description, setDescription] = useState(expense?.description ?? '');
  const [category, setCategory] = useState<ExpenseCategory | ''>(expense?.category ?? '');
  const [amount, setAmount] = useState(centsToInput(expense?.amountCents));
  const [spentOn, setSpentOn] = useState(expense?.spentOn ?? todayInBrazil());
  const [notes, setNotes] = useState(expense?.notes ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const serverFields = save.error instanceof ApiRequestError ? save.error.fields : undefined;
  const fieldError = (key: string, server = key) => errors[key] || serverFields?.[server]?.[0];

  function submit() {
    const amountCents = parseMoney(amount);
    const next: Record<string, string> = {};
    if (description.trim().length < 2) next.description = 'Descreva o gasto';
    if (!category) next.category = 'Escolha o tipo';
    if (!amountCents) next.amount = 'Informe o valor';
    if (!spentOn) next.spentOn = 'Informe a data';
    setErrors(next);
    setSaved(false);
    if (Object.keys(next).length > 0) return;
    save.mutate(
      {
        id: expense?.id,
        description,
        category: category as ExpenseCategory,
        amountCents: amountCents!,
        spentOn,
        notes: notes || null,
      },
      {
        onSuccess: () => {
          if (expense) {
            onDone();
          } else {
            setDescription('');
            setAmount('');
            setNotes('');
            setSaved(true);
          }
        },
      },
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {save.error && !serverFields && <Alert>{save.error.message}</Alert>}
      {saved && <Alert variant="success">Gasto registrado.</Alert>}
      <TextField
        label="O que foi"
        placeholder="Ex.: Sacolinhas e etiquetas"
        maxLength={100}
        value={description}
        error={fieldError('description')}
        onChange={(e) => setDescription(e.target.value)}
      />
      <ChoiceChips
        label="Tipo"
        options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: EXPENSE_CATEGORY_LABELS[c] }))}
        value={category}
        error={fieldError('category')}
        onChange={setCategory}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Valor (R$)"
          inputMode="decimal"
          placeholder="0,00"
          value={amount}
          error={fieldError('amount', 'amountCents')}
          onChange={(e) => setAmount(e.target.value)}
        />
        <TextField
          label="Data"
          type="date"
          value={spentOn}
          error={fieldError('spentOn')}
          onChange={(e) => setSpentOn(e.target.value)}
        />
      </div>
      <TextField
        label="Observação (opcional)"
        maxLength={500}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" isLoading={save.isPending}>
          {expense ? 'Salvar alterações' : 'Registrar gasto'}
        </Button>
        {expense && (
          <Button variant="ghost" onClick={onDone}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  );
}

function Sum({ count, cents, word }: { count: number; cents: number; word: string }) {
  return (
    <p className="mb-3 text-sm text-stone-700">
      {count} {count === 1 ? word : `${word}s`} · <strong>{formatMoney(cents)}</strong> no período
    </p>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-2xl border border-brand-100 bg-white px-4 py-10 text-center text-stone-600">
      {children}
    </p>
  );
}

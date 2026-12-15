import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { StoreCustomerRow } from '@loja/shared';
import { ApiRequestError } from '../../../api/client';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { Pagination } from '../../../components/ui/Pagination';
import { SearchField } from '../../../components/ui/SearchField';
import { PageSpinner } from '../../../components/ui/Spinner';
import { TextAreaField } from '../../../components/ui/TextAreaField';
import { TextField } from '../../../components/ui/TextField';
import { WhatsAppIcon } from '../../../components/ui/icons';
import { formatPhone } from '../../../lib/format';
import { formatMoney } from '../../../lib/money';
import { useDebouncedValue } from '../../../lib/use-debounced-value';
import { useDeleteStoreCustomer, useSaveStoreCustomer, useStoreCustomers } from '../use-admin';

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' });

/** Clientes que a vendedora cadastrou (quem compra fora do site). */
export function StoreCustomers() {
  const [params, setParams] = useSearchParams();
  const search = params.get('busca') ?? '';
  const page = Number(params.get('pagina')) || 1;
  const [text, setText] = useState(search);
  const debounced = useDebouncedValue(text);
  useEffect(() => {
    const value = debounced.trim();
    if (value === search) return;
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set('busca', value);
        else next.delete('busca');
        next.delete('pagina');
        return next;
      },
      { replace: true },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reagir só à busca digitada
  }, [debounced]);

  const customers = useStoreCustomers({ search: search || undefined, page });
  const [editing, setEditing] = useState<StoreCustomerRow | null>(null);
  const [toDelete, setToDelete] = useState<StoreCustomerRow | null>(null);
  const remove = useDeleteStoreCustomer();

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr] lg:items-start">
      <section className="rounded-2xl border border-brand-100 bg-white p-4 sm:p-6">
        <h3 className="mb-4 font-bold text-stone-900">
          {editing ? `Editar ${editing.name}` : 'Nova cliente'}
        </h3>
        <StoreCustomerForm
          key={editing?.id ?? 'nova'}
          customer={editing}
          onDone={() => setEditing(null)}
        />
      </section>

      <section className="flex flex-col gap-4">
        <SearchField
          label="Buscar clientes cadastradas por você"
          placeholder="Nome, telefone, e-mail ou @"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className={customers.isPlaceholderData ? 'opacity-60' : ''}>
          {customers.isPending ? (
            <PageSpinner />
          ) : customers.isError ? (
            <Alert>Não foi possível carregar as clientes.</Alert>
          ) : customers.data.items.length === 0 ? (
            <p className="rounded-2xl border border-brand-100 bg-white px-4 py-10 text-center text-stone-600">
              {search
                ? 'Nenhuma cliente encontrada.'
                : 'Nenhuma cliente cadastrada ainda. Cadastre aqui ou direto ao registrar uma venda.'}
            </p>
          ) : (
            <>
              <ul className="divide-y divide-stone-100 rounded-2xl border border-brand-100 bg-white">
                {customers.data.items.map((customer) => (
                  <li key={customer.id} className="flex flex-col gap-1 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-semibold text-stone-900">{customer.name}</p>
                      <p className="text-right text-sm">
                        <span className="font-bold text-stone-900 tabular-nums">
                          {formatMoney(customer.totalSpentCents)}
                        </span>
                        <span className="block text-xs text-stone-500">
                          {customer.salesCount} {customer.salesCount === 1 ? 'compra' : 'compras'}
                        </span>
                      </p>
                    </div>
                    <p className="text-sm text-stone-600">
                      {[
                        customer.phone && formatPhone(customer.phone),
                        customer.instagram && `@${customer.instagram}`,
                        customer.email,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Sem contato'}
                    </p>
                    {customer.lastPurchaseAt && (
                      <p className="text-xs text-stone-500">
                        Última compra: {dateFormat.format(new Date(customer.lastPurchaseAt))}
                      </p>
                    )}
                    {customer.notes && (
                      <p className="text-sm text-stone-600 italic">{customer.notes}</p>
                    )}
                    <div className="-ml-3 flex flex-wrap gap-1 text-sm font-semibold">
                      <Link
                        to={`/admin/clientes/historico/store/${customer.id}`}
                        className="rounded-full px-3 py-1.5 text-brand-700 hover:bg-brand-50"
                      >
                        Ver compras
                      </Link>
                      {customer.phone && (
                        <a
                          href={`https://wa.me/55${customer.phone}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-emerald-700 hover:bg-emerald-50"
                        >
                          <WhatsAppIcon className="size-4" /> WhatsApp
                        </a>
                      )}
                      <button
                        type="button"
                        className="rounded-full px-3 py-1.5 text-brand-700 hover:bg-brand-50"
                        onClick={() => {
                          setEditing(customer);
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
                          setToDelete(customer);
                        }}
                      >
                        Excluir
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              <Pagination
                page={customers.data.page}
                totalPages={customers.data.totalPages}
                onChange={(next) =>
                  setParams((current) => {
                    const updated = new URLSearchParams(current);
                    updated.set('pagina', String(next));
                    return updated;
                  })
                }
              />
            </>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={toDelete !== null}
        title={`Excluir a ficha de ${toDelete?.name}?`}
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
        {remove.error ? (
          <Alert>{remove.error.message}</Alert>
        ) : (
          'As vendas dela continuam nos relatórios (com o nome), mas a ficha e os contatos são apagados.'
        )}
      </ConfirmDialog>
    </div>
  );
}

function StoreCustomerForm({
  customer,
  onDone,
}: {
  customer: StoreCustomerRow | null;
  onDone: () => void;
}) {
  const save = useSaveStoreCustomer();
  const [name, setName] = useState(customer?.name ?? '');
  const [phone, setPhone] = useState(customer?.phone ? formatPhone(customer.phone) : '');
  const [instagram, setInstagram] = useState(customer?.instagram ? `@${customer.instagram}` : '');
  const [email, setEmail] = useState(customer?.email ?? '');
  const [notes, setNotes] = useState(customer?.notes ?? '');
  const [saved, setSaved] = useState(false);
  const fields = save.error instanceof ApiRequestError ? save.error.fields : undefined;

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setSaved(false);
        save.mutate(
          {
            id: customer?.id,
            name,
            phone: phone || null,
            instagram: instagram || null,
            email: email || null,
            notes: notes || null,
          },
          {
            onSuccess: () => {
              if (customer) {
                onDone();
              } else {
                setName('');
                setPhone('');
                setInstagram('');
                setEmail('');
                setNotes('');
                setSaved(true);
              }
            },
          },
        );
      }}
    >
      {save.error && !fields && <Alert>{save.error.message}</Alert>}
      {saved && <Alert variant="success">Cliente cadastrada.</Alert>}
      <TextField
        label="Nome"
        value={name}
        error={fields?.name?.[0]}
        onChange={(e) => setName(e.target.value)}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="WhatsApp (opcional)"
          inputMode="tel"
          placeholder="(11) 99999-8888"
          value={phone}
          error={fields?.phone?.[0]}
          onChange={(e) => setPhone(formatPhone(e.target.value))}
        />
        <TextField
          label="Instagram (opcional)"
          placeholder="@perfil"
          value={instagram}
          error={fields?.instagram?.[0]}
          onChange={(e) => setInstagram(e.target.value)}
        />
      </div>
      <TextField
        label="E-mail (opcional)"
        type="email"
        value={email}
        error={fields?.email?.[0]}
        onChange={(e) => setEmail(e.target.value)}
      />
      <TextAreaField
        label="Anotações (opcional)"
        rows={2}
        maxLength={500}
        placeholder="Ex.: prefere prata, aniversário em maio"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" isLoading={save.isPending}>
          {customer ? 'Salvar alterações' : 'Cadastrar cliente'}
        </Button>
        {customer && (
          <Button variant="ghost" onClick={onDone}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  );
}

import { useState } from 'react';
import type { CustomerOption } from '@loja/shared';
import { ApiRequestError } from '../../../api/client';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { SearchField } from '../../../components/ui/SearchField';
import { TextField } from '../../../components/ui/TextField';
import { formatPhone } from '../../../lib/format';
import { useDebouncedValue } from '../../../lib/use-debounced-value';
import { useCustomerOptions, useSaveStoreCustomer } from '../use-admin';

/**
 * Escolhe a cliente da venda: busca nas clientes que você cadastrou e nas que se
 * cadastraram no site, ou cadastra uma nova ali mesmo. Também pode ficar sem cliente.
 */
export function CustomerPicker({
  value,
  onChange,
}: {
  value: CustomerOption | null;
  onChange: (customer: CustomerOption | null) => void;
}) {
  const [text, setText] = useState('');
  const [creating, setCreating] = useState(false);
  const search = useDebouncedValue(text.trim(), 300);
  const options = useCustomerOptions(search);

  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3">
        <div className="min-w-0">
          <p className="font-semibold text-stone-900">{value.name}</p>
          <p className="truncate text-sm text-stone-600">
            {value.kind === 'site' ? 'Cliente do site' : 'Cadastrada por você'}
            {value.detail &&
              ` · ${/^\d+$/.test(value.detail) ? formatPhone(value.detail) : value.detail}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange(null)}
          className="shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold text-brand-700 hover:bg-white"
        >
          Trocar
        </button>
      </div>
    );
  }

  if (creating) {
    return (
      <NewCustomerForm
        initialName={text}
        onCancel={() => setCreating(false)}
        onCreated={(customer) => {
          setCreating(false);
          onChange(customer);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <SearchField
        label="Buscar cliente"
        placeholder="Nome, telefone ou @ da cliente"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {options.data && options.data.length > 0 && (
        <ul className="flex max-h-64 flex-col overflow-y-auto rounded-2xl border border-stone-200 bg-white">
          {options.data.map((option) => (
            <li key={`${option.kind}-${option.id}`}>
              <button
                type="button"
                onClick={() => onChange(option)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-brand-50"
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-stone-900">{option.name}</span>
                  {option.detail && (
                    <span className="block truncate text-xs text-stone-500">
                      {/^\d+$/.test(option.detail) ? formatPhone(option.detail) : option.detail}
                    </span>
                  )}
                </span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                    option.kind === 'site'
                      ? 'bg-brand-100 text-brand-800'
                      : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  {option.kind === 'site' ? 'Site' : 'Sua cliente'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {search && options.data?.length === 0 && (
        <p className="text-sm text-stone-600">Nenhuma cliente encontrada.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setCreating(true)}>
          + Cadastrar nova cliente
        </Button>
      </div>
      <p className="text-xs text-stone-500">
        Opcional: sem cliente, a venda entra no relatório como “venda avulsa”.
      </p>
    </div>
  );
}

function NewCustomerForm({
  initialName,
  onCancel,
  onCreated,
}: {
  initialName: string;
  onCancel: () => void;
  onCreated: (customer: CustomerOption) => void;
}) {
  const save = useSaveStoreCustomer();
  const [name, setName] = useState(/^[\d@]/.test(initialName) ? '' : initialName);
  const [phone, setPhone] = useState(/^\d/.test(initialName) ? formatPhone(initialName) : '');
  const [instagram, setInstagram] = useState(initialName.startsWith('@') ? initialName : '');
  const fields = save.error instanceof ApiRequestError ? save.error.fields : undefined;

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-brand-200 bg-white p-4">
      <h4 className="font-bold text-stone-900">Nova cliente</h4>
      {save.error && !fields && <Alert>{save.error.message}</Alert>}
      <TextField
        label="Nome"
        value={name}
        autoFocus
        onChange={(e) => setName(e.target.value)}
        error={fields?.name?.[0]}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label="WhatsApp (opcional)"
          inputMode="tel"
          placeholder="(11) 99999-8888"
          value={phone}
          onChange={(e) => setPhone(formatPhone(e.target.value))}
          error={fields?.phone?.[0]}
        />
        <TextField
          label="Instagram (opcional)"
          placeholder="@perfil"
          value={instagram}
          onChange={(e) => setInstagram(e.target.value)}
          error={fields?.instagram?.[0]}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          isLoading={save.isPending}
          onClick={() =>
            save.mutate(
              { name, phone: phone || null, instagram: instagram || null },
              {
                onSuccess: (customer) =>
                  onCreated({
                    kind: 'store',
                    id: customer.id,
                    name: customer.name,
                    detail:
                      customer.phone ?? (customer.instagram ? `@${customer.instagram}` : null),
                  }),
              },
            )
          }
        >
          Salvar cliente
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}

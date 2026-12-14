import { useState } from 'react';
import { MAX_ADDRESSES, type Address } from '@loja/shared';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { PageTitle } from '../../components/ui/PageTitle';
import { PageSpinner } from '../../components/ui/Spinner';
import { formatCep } from '../../lib/format';
import { Section } from './AccountLayout';
import { AddressForm } from './AddressForm';
import { useAddresses, useDeleteAddress, useSaveAddress } from './use-account';

export function AddressesPage() {
  const { data: addresses, isPending, isError } = useAddresses();
  // null = vendo a lista; 'new' = criando; Address = editando aquele endereço
  const [editing, setEditing] = useState<Address | 'new' | null>(null);
  const [toDelete, setToDelete] = useState<Address | null>(null);
  const deleteAddress = useDeleteAddress();
  const saveAddress = useSaveAddress();

  if (isPending) return <PageSpinner />;
  if (isError) return <Alert>Não foi possível carregar seus endereços. Tente novamente.</Alert>;

  if (editing) {
    return (
      <Section title={editing === 'new' ? 'Novo endereço' : 'Editar endereço'}>
        <PageTitle title="Endereços" />
        <AddressForm
          address={editing === 'new' ? undefined : editing}
          onDone={() => setEditing(null)}
          onCancel={() => setEditing(null)}
        />
      </Section>
    );
  }

  function makeDefault(address: Address) {
    const { id, ...data } = address;
    saveAddress.mutate({ ...data, id, isDefault: true });
  }

  const canAddMore = addresses.length < MAX_ADDRESSES;

  return (
    <Section title="Endereços de entrega" description="Onde você quer receber seus pedidos.">
      <PageTitle title="Endereços" />

      {addresses.length === 0 ? (
        <p className="rounded-xl bg-brand-50 px-4 py-6 text-center text-sm text-stone-600">
          Você ainda não cadastrou nenhum endereço.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {addresses.map((address) => (
            <li
              key={address.id}
              className={`rounded-xl border p-4 ${address.isDefault ? 'border-brand-300 bg-brand-50/50' : 'border-stone-200'}`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-bold text-stone-900">{address.label ?? 'Endereço'}</p>
                {address.isDefault && (
                  <span className="rounded-full bg-brand-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                    Padrão
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-stone-700">
                {address.street}, {address.number}
                {address.complement && ` — ${address.complement}`}
              </p>
              <p className="text-sm text-stone-700">
                {address.district}, {address.city} - {address.state}
              </p>
              <p className="text-sm text-stone-500">CEP {formatCep(address.cep)}</p>

              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold">
                <button
                  type="button"
                  className="py-1 text-brand-700 hover:underline"
                  onClick={() => setEditing(address)}
                >
                  Editar
                </button>
                {!address.isDefault && (
                  <button
                    type="button"
                    className="py-1 text-brand-700 hover:underline disabled:opacity-50"
                    onClick={() => makeDefault(address)}
                    disabled={saveAddress.isPending}
                  >
                    Tornar padrão
                  </button>
                )}
                <button
                  type="button"
                  className="py-1 text-stone-500 hover:text-red-700 hover:underline"
                  onClick={() => setToDelete(address)}
                >
                  Excluir
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {canAddMore ? (
        <Button className="mt-5 w-full sm:w-auto" onClick={() => setEditing('new')}>
          + Adicionar endereço
        </Button>
      ) : (
        <p className="mt-5 text-sm text-stone-500">
          Você atingiu o limite de {MAX_ADDRESSES} endereços.
        </p>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Excluir endereço?"
        danger
        confirmLabel="Excluir"
        isLoading={deleteAddress.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (!toDelete) return;
          deleteAddress.mutate(toDelete.id, { onSettled: () => setToDelete(null) });
        }}
      >
        {toDelete && (
          <>
            {toDelete.street}, {toDelete.number} — {toDelete.city}/{toDelete.state}
          </>
        )}
      </ConfirmDialog>
    </Section>
  );
}

import { useState } from 'react';
import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { collectionSchema, type AdminCollection, type CollectionInput } from '@loja/shared';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { CheckboxField } from '../../../components/ui/CheckboxField';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { PageTitle } from '../../../components/ui/PageTitle';
import { PageSpinner } from '../../../components/ui/Spinner';
import { TextField } from '../../../components/ui/TextField';
import { ApiRequestError } from '../../../api/client';
import { showServerErrors } from '../../../lib/form-errors';
import { AdminHeader } from '../AdminLayout';
import { useAdminCollections, useDeleteCollection, useSaveCollection } from '../use-admin';

/** Endereço da coleção na loja (o mesmo que vai no botão do banner). */
export const collectionPath = (slug: string) => `/produtos?colecao=${encodeURIComponent(slug)}`;

export function CollectionsPage() {
  const { data: collections, isPending, isError } = useAdminCollections();
  const [toDelete, setToDelete] = useState<AdminCollection | null>(null);
  const deleteCollection = useDeleteCollection();

  function confirmDelete() {
    if (!toDelete) return;
    deleteCollection.mutate(toDelete.id, { onSuccess: () => setToDelete(null) });
  }

  return (
    <>
      <PageTitle title="Coleções · Painel admin" />
      <AdminHeader
        title="Coleções"
        description="Agrupe produtos de categorias diferentes para uma campanha, como Natal ou Dia das Mães. Marque os produtos na tela de cada produto."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_2fr] lg:items-start">
        <section className="rounded-2xl border border-brand-100 bg-white p-5 sm:p-6">
          <h3 className="font-bold text-stone-900">Nova coleção</h3>
          <div className="mt-4">
            <CollectionForm submitLabel="Adicionar" />
          </div>
        </section>

        <section className="rounded-2xl border border-brand-100 bg-white p-5 sm:p-6">
          <h3 className="font-bold text-stone-900">Coleções cadastradas</h3>
          <div className="mt-4">
            {isPending ? (
              <PageSpinner />
            ) : isError ? (
              <Alert>Não foi possível carregar as coleções. Tente novamente.</Alert>
            ) : collections.length === 0 ? (
              <p className="rounded-xl bg-brand-50 px-4 py-6 text-center text-sm text-stone-600">
                Nenhuma coleção ainda. Crie a primeira ao lado, por exemplo “Natal”.
              </p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {collections.map((collection) => (
                  <CollectionRow
                    key={collection.id}
                    collection={collection}
                    onDelete={() => {
                      deleteCollection.reset();
                      setToDelete(collection);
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
        title={`Excluir a coleção "${toDelete?.name}"?`}
        confirmLabel="Excluir"
        danger
        isLoading={deleteCollection.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      >
        {deleteCollection.error ? (
          <Alert>{deleteCollection.error.message}</Alert>
        ) : (
          'Os produtos continuam na loja; só deixam de fazer parte desta coleção. Se for usar de novo depois, prefira “Desligar”.'
        )}
      </ConfirmDialog>
    </>
  );
}

function CollectionRow({
  collection,
  onDelete,
}: {
  collection: AdminCollection;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const toggle = useSaveCollection();

  if (editing) {
    return (
      <li className="py-4">
        <CollectionForm
          collection={collection}
          submitLabel="Salvar"
          onDone={() => setEditing(false)}
          onCancel={() => setEditing(false)}
        />
      </li>
    );
  }

  const count = collection.productCount;
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 font-semibold text-stone-900">
          {collection.name}
          {collection.isActive ? (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
              Na loja
            </span>
          ) : (
            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-semibold text-stone-600">
              Desligada
            </span>
          )}
        </p>
        <p className="text-sm text-stone-500">
          {count === 1 ? '1 produto' : `${count} produtos`}
          {collection.isActive && count > 0 && (
            <>
              {' · '}
              <Link
                to={collectionPath(collection.slug)}
                target="_blank"
                className="font-semibold text-brand-700 underline-offset-2 hover:underline"
              >
                Ver na loja
              </Link>
            </>
          )}
        </p>
        {toggle.error && <p className="mt-1 text-sm text-red-700">{toggle.error.message}</p>}
      </div>
      <div className="flex flex-wrap gap-1 text-sm font-semibold">
        <button
          type="button"
          className="rounded-full px-3 py-2 text-brand-700 hover:bg-brand-50 disabled:opacity-50"
          disabled={toggle.isPending}
          onClick={() =>
            toggle.mutate({
              id: collection.id,
              name: collection.name,
              isActive: !collection.isActive,
            })
          }
        >
          {collection.isActive ? 'Desligar' : 'Ligar'}
        </button>
        <button
          type="button"
          className="rounded-full px-3 py-2 text-brand-700 hover:bg-brand-50"
          onClick={() => setEditing(true)}
        >
          Renomear
        </button>
        <button
          type="button"
          className="rounded-full px-3 py-2 text-red-700 hover:bg-red-50"
          onClick={onDelete}
        >
          Excluir
        </button>
      </div>
    </li>
  );
}

type CollectionFormProps = {
  collection?: AdminCollection;
  submitLabel: string;
  onDone?: () => void;
  onCancel?: () => void;
};

/** Usado para criar e para renomear. */
function CollectionForm({ collection, submitLabel, onDone, onCancel }: CollectionFormProps) {
  const saveCollection = useSaveCollection();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CollectionInput>({
    resolver: zodResolver(collectionSchema),
    defaultValues: { name: collection?.name ?? '', isActive: collection?.isActive ?? true },
  });

  const onSubmit = handleSubmit((data) =>
    saveCollection.mutate(
      { ...data, id: collection?.id },
      {
        onSuccess: () => {
          reset(collection ? data : { name: '', isActive: true });
          onDone?.();
        },
        onError: (error) => {
          if (error instanceof ApiRequestError && error.fields) showServerErrors(error, setError);
          else setError('root.server', { message: error.message });
        },
      },
    ),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
      {errors.root?.server && !errors.name && <Alert>{errors.root.server.message}</Alert>}
      <TextField
        label={collection ? 'Novo nome' : 'Nome'}
        placeholder="Ex.: Natal"
        autoFocus={Boolean(collection)}
        error={errors.name?.message}
        {...register('name')}
      />
      {!collection && (
        <CheckboxField
          label="Mostrar na loja"
          description="Desmarque para preparar a coleção antes da campanha começar."
          {...register('isActive')}
        />
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" isLoading={saveCollection.isPending}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  );
}

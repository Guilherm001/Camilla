import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { categorySchema, type AdminCategory, type CategoryInput } from '@loja/shared';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { PageTitle } from '../../../components/ui/PageTitle';
import { PageSpinner } from '../../../components/ui/Spinner';
import { TextField } from '../../../components/ui/TextField';
import { ApiRequestError } from '../../../api/client';
import { showServerErrors } from '../../../lib/form-errors';
import { AdminHeader } from '../AdminLayout';
import { ReorderList } from '../components/ReorderList';
import {
  useAdminCategories,
  useDeleteCategory,
  useReorderCategories,
  useSaveCategory,
} from '../use-admin';

export function CategoriesPage() {
  const { data: categories, isPending, isError } = useAdminCategories();
  const [toDelete, setToDelete] = useState<AdminCategory | null>(null);
  const deleteCategory = useDeleteCategory();

  function confirmDelete() {
    if (!toDelete) return;
    deleteCategory.mutate(toDelete.id, { onSuccess: () => setToDelete(null) });
  }

  return (
    <>
      <PageTitle title="Categorias · Painel admin" />
      <AdminHeader
        title="Categorias"
        description="Cada produto pertence a uma categoria. A vitrine só mostra categorias com produtos ativos."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_2fr] lg:items-start">
        <section className="rounded-2xl border border-brand-100 bg-white p-5 sm:p-6">
          <h3 className="font-bold text-stone-900">Nova categoria</h3>
          <div className="mt-4">
            <CategoryForm submitLabel="Adicionar" />
          </div>
        </section>

        <section className="rounded-2xl border border-brand-100 bg-white p-5 sm:p-6">
          <h3 className="font-bold text-stone-900">Categorias cadastradas</h3>
          <div className="mt-4">
            {isPending ? (
              <PageSpinner />
            ) : isError ? (
              <Alert>Não foi possível carregar as categorias. Tente novamente.</Alert>
            ) : categories.length === 0 ? (
              <p className="rounded-xl bg-brand-50 px-4 py-6 text-center text-sm text-stone-600">
                Nenhuma categoria ainda. Cadastre a primeira ao lado.
              </p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {categories.map((category) => (
                  <CategoryRow
                    key={category.id}
                    category={category}
                    onDelete={() => {
                      deleteCategory.reset();
                      setToDelete(category);
                    }}
                  />
                ))}
              </ul>
            )}
          </div>
        </section>

        {categories && categories.length > 1 && (
          <section className="rounded-2xl border border-brand-100 bg-white p-5 sm:p-6 lg:col-start-2">
            <h3 className="font-bold text-stone-900">Ordem na loja</h3>
            <p className="mt-1 mb-4 text-sm text-stone-600">
              É a ordem das bolinhas da página inicial, do menu e do filtro da vitrine. Use as setas
              e toque em “Salvar ordem”.
            </p>
            <CategoryOrder categories={categories} />
          </section>
        )}
      </div>

      <ConfirmDialog
        open={toDelete !== null}
        title={`Excluir a categoria "${toDelete?.name}"?`}
        confirmLabel="Excluir"
        danger
        isLoading={deleteCategory.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      >
        {deleteCategory.error ? (
          <Alert>{deleteCategory.error.message}</Alert>
        ) : (
          'Essa ação não pode ser desfeita.'
        )}
      </ConfirmDialog>
    </>
  );
}

/** Uma linha da lista: mostra a categoria ou, ao clicar em "Renomear", o formulário. */
function CategoryRow({ category, onDelete }: { category: AdminCategory; onDelete: () => void }) {
  const [editing, setEditing] = useState(false);
  const hasProducts = category.productCount > 0;

  if (editing) {
    return (
      <li className="py-4">
        <CategoryForm
          category={category}
          submitLabel="Salvar"
          onDone={() => setEditing(false)}
          onCancel={() => setEditing(false)}
        />
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4">
      <div>
        <p className="font-semibold text-stone-900">{category.name}</p>
        <p className="text-sm text-stone-500">
          {category.productCount === 1 ? '1 produto' : `${category.productCount} produtos`} ·{' '}
          <span className="font-mono text-xs">/{category.slug}</span>
        </p>
      </div>
      <div className="flex gap-1 text-sm font-semibold">
        <button
          type="button"
          className="rounded-full px-3 py-2 text-brand-700 hover:bg-brand-50"
          onClick={() => setEditing(true)}
        >
          Renomear
        </button>
        <button
          type="button"
          className="rounded-full px-3 py-2 text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:text-stone-300 disabled:hover:bg-transparent"
          onClick={onDelete}
          disabled={hasProducts}
          title={hasProducts ? 'Mova ou exclua os produtos desta categoria antes' : undefined}
        >
          Excluir
        </button>
      </div>
    </li>
  );
}

type CategoryFormProps = {
  category?: AdminCategory;
  submitLabel: string;
  onDone?: () => void;
  onCancel?: () => void;
};

/** Formulário de um campo só, usado para criar e para renomear. */
function CategoryForm({ category, submitLabel, onDone, onCancel }: CategoryFormProps) {
  const saveCategory = useSaveCategory();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CategoryInput>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: category?.name ?? '' },
  });

  const onSubmit = handleSubmit((data) =>
    saveCategory.mutate(
      { ...data, id: category?.id },
      {
        onSuccess: () => {
          reset({ name: category ? data.name : '' });
          onDone?.();
        },
        onError: (error) => {
          // Nome repetido vem como erro do campo; o resto, como mensagem geral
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
        label={category ? 'Novo nome' : 'Nome'}
        placeholder="Ex.: Tornozeleiras"
        autoFocus={Boolean(category)}
        error={errors.name?.message}
        {...register('name')}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" isLoading={saveCategory.isPending}>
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

function CategoryOrder({ categories }: { categories: AdminCategory[] }) {
  const reorder = useReorderCategories();
  return (
    <ReorderList
      items={categories.map((c) => ({
        id: c.id,
        label: c.name,
        detail:
          c.productCount === 0
            ? 'Sem produtos (não aparece na loja)'
            : `${c.productCount} produto${c.productCount > 1 ? 's' : ''}`,
        muted: c.productCount === 0,
      }))}
      onSave={(ids) => reorder.mutate(ids)}
      isSaving={reorder.isPending}
      saved={reorder.isSuccess}
      error={reorder.error?.message}
    />
  );
}

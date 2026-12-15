import { useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import type { AdminProduct } from '@loja/shared';
import { ApiRequestError } from '../../../api/client';
import { Alert } from '../../../components/ui/Alert';
import { Button, ButtonLink } from '../../../components/ui/Button';
import { CheckboxField } from '../../../components/ui/CheckboxField';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { PageTitle } from '../../../components/ui/PageTitle';
import { SelectField } from '../../../components/ui/SelectField';
import { PageSpinner } from '../../../components/ui/Spinner';
import { TextAreaField } from '../../../components/ui/TextAreaField';
import { TextField } from '../../../components/ui/TextField';
import { ArrowLeftIcon, CopyIcon } from '../../../components/ui/icons';
import { formatMoney, parseMoney } from '../../../lib/money';
import {
  useAdminCategories,
  useAdminProduct,
  useDeleteProduct,
  useSaveProduct,
} from '../use-admin';
import { CollectionsPicker } from './CollectionsPicker';
import { ImagesManager } from './ImagesManager';
import {
  productFormSchema,
  serverFieldMap,
  toCopyValues,
  toFormValues,
  toProductInput,
  type ProductFormValues,
} from './product-form';
import { VariantsEditor } from './VariantsEditor';

/** /admin/produtos/novo (criar) e /admin/produtos/:id (editar) */
export function ProductFormPage() {
  const { id } = useParams();
  const product = useAdminProduct(id);
  const categories = useAdminCategories();
  // /admin/produtos/novo?copiar=ID: o produto novo começa com os dados de outro
  const [params] = useSearchParams();
  const copyId = id ? undefined : (params.get('copiar') ?? undefined);
  const source = useAdminProduct(copyId);

  if ((id && product.isPending) || (copyId && source.isPending) || categories.isPending) {
    return <PageSpinner />;
  }
  if (product.isError || categories.isError) {
    const notFound = product.error instanceof ApiRequestError && product.error.status === 404;
    return (
      <div className="flex flex-col items-start gap-4">
        <Alert>
          {notFound
            ? 'Produto não encontrado. Ele pode ter sido excluído.'
            : 'Não foi possível carregar o produto. Tente novamente.'}
        </Alert>
        <ButtonLink to="/admin/produtos" variant="secondary">
          Voltar para os produtos
        </ButtonLink>
      </div>
    );
  }

  // A "key" recria o formulário do zero se a pessoa trocar de produto
  return (
    <ProductForm
      key={id ?? `novo-${copyId ?? ''}`}
      product={product.data}
      copyFrom={copyId ? source.data : undefined}
      categoryOptions={categories.data.map((c) => ({ value: c.id, label: c.name }))}
    />
  );
}

type ProductFormProps = {
  product?: AdminProduct;
  /** Duplicar: produto de onde vêm os dados iniciais */
  copyFrom?: AdminProduct;
  categoryOptions: { value: string; label: string }[];
};

function ProductForm({ product, copyFrom, categoryOptions }: ProductFormProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const justCreated = (location.state as { created?: boolean } | null)?.created === true;
  const [saved, setSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const saveProduct = useSaveProduct();
  const deleteProduct = useDeleteProduct();

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    // Lido só uma vez, ao montar. Assim, recarregar as fotos não apaga o que foi digitado.
    defaultValues: product || !copyFrom ? toFormValues(product) : toCopyValues(copyFrom),
  });

  const onSubmit = handleSubmit((values) => {
    setSaved(false);
    saveProduct.mutate(
      { ...toProductInput(values), id: product?.id },
      {
        onSuccess: (savedProduct) => {
          if (!product) {
            // Produto novo: vai para a edição, onde dá para enviar as fotos
            navigate(`/admin/produtos/${savedProduct.id}`, {
              replace: true,
              state: { created: true },
            });
            return;
          }
          // Recarrega o formulário com o que a API devolveu: as variações novas
          // ganham id e os SKUs gerados aparecem.
          reset(toFormValues(savedProduct));
          setSaved(true);
        },
        onError: (error) => {
          if (error instanceof ApiRequestError && error.fields) {
            for (const [field, messages] of Object.entries(error.fields)) {
              const formField = serverFieldMap[field];
              if (formField && messages[0]) setError(formField, { message: messages[0] });
              else if (field === 'variants' && messages[0]) {
                setError('root.variants', { message: messages[0] });
              }
            }
            setError('root.server', { message: 'Confira os campos destacados abaixo.' });
            return;
          }
          setError('root.server', { message: error.message });
        },
      },
    );
  });

  // Mostra quanto o desconto representa, para ajudar quem está cadastrando
  const price = parseMoney(useWatch({ control, name: 'price' }));
  const promo = parseMoney(useWatch({ control, name: 'promoPrice' }));
  const discount = price && promo && promo < price ? Math.round((1 - promo / price) * 100) : null;

  const title = product ? product.name : 'Novo produto';

  return (
    <>
      <PageTitle title={`${title} · Painel admin`} />

      <Link
        to="/admin/produtos"
        className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"
      >
        <ArrowLeftIcon className="size-4" /> Produtos
      </Link>
      <div className="mt-2 mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-bold text-stone-900">{title}</h2>
          {product && !product.isActive && (
            <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-600">
              Inativo
            </span>
          )}
        </div>
        {product && (
          <ButtonLink
            to={`/admin/produtos/novo?copiar=${product.id}`}
            variant="secondary"
            title="Criar um produto novo a partir deste"
          >
            <CopyIcon className="size-5" /> Duplicar
          </ButtonLink>
        )}
      </div>

      {copyFrom && !product && (
        <div className="mb-4">
          <Alert variant="info">
            Cópia de <strong>{copyFrom.name}</strong>. Confira o nome e as variações e informe o
            estoque. As fotos não são copiadas, e o produto começa <strong>inativo</strong>: ative
            depois de colocar as fotos.
          </Alert>
        </div>
      )}

      {justCreated && !isDirty && !saved && (
        <div className="mb-4">
          <Alert variant="success">Produto criado! Agora adicione as fotos logo abaixo.</Alert>
        </div>
      )}

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        {errors.root?.server && <Alert>{errors.root.server.message}</Alert>}
        {saved && !isDirty && <Alert variant="success">Alterações salvas.</Alert>}

        <Card title="Informações">
          <div className="flex flex-col gap-4">
            <TextField label="Nome" error={errors.name?.message} {...register('name')} />
            <TextAreaField
              label="Descrição"
              hint="Material, medidas, cuidados... É o texto que aparece na página do produto."
              error={errors.description?.message}
              {...register('description')}
            />
            {categoryOptions.length === 0 ? (
              <Alert variant="info">
                Cadastre uma categoria antes de criar produtos.{' '}
                <Link to="/admin/categorias" className="font-semibold underline">
                  Ir para categorias
                </Link>
              </Alert>
            ) : (
              <SelectField
                label="Categoria"
                options={categoryOptions}
                error={errors.categoryId?.message}
                {...register('categoryId')}
              />
            )}
            <CheckboxField
              label="Produto ativo"
              description="Produtos inativos ficam guardados, mas não aparecem na vitrine."
              {...register('isActive')}
            />
            <CheckboxField
              label="⭐ Destaque na página inicial"
              description="Aparece na fileira de destaques, logo abaixo das categorias."
              {...register('isFeatured')}
            />
          </div>
        </Card>

        <Card title="Coleções">
          <p className="mb-4 text-sm text-stone-600">
            Além da categoria, o produto pode entrar em campanhas, como “Natal”. Desligar a coleção
            não muda nada no produto.
          </p>
          <Controller
            control={control}
            name="collectionIds"
            render={({ field, fieldState }) => (
              <CollectionsPicker
                value={field.value}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
            )}
          />
        </Card>

        <Card title="Preço e peso">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Preço (R$)"
              inputMode="decimal"
              placeholder="49,90"
              error={errors.price?.message}
              {...register('price')}
            />
            <TextField
              label="Preço promocional (R$)"
              inputMode="decimal"
              placeholder="Opcional"
              hint={
                discount
                  ? `${discount}% de desconto: de ${formatMoney(price!)} por ${formatMoney(promo!)}`
                  : 'Deixe em branco se o produto não estiver em promoção.'
              }
              error={errors.promoPrice?.message}
              {...register('promoPrice')}
            />
            <TextField
              label="Peso de uma unidade (gramas)"
              inputMode="numeric"
              placeholder="50"
              hint="Usado para calcular o frete. Na dúvida, pese a peça; a embalagem já é somada."
              error={errors.weight?.message}
              {...register('weight')}
            />
          </div>
        </Card>

        <Card
          title="Variações"
          description="Cada combinação de cor, tamanho e modelo tem o próprio estoque. Deixe em branco o que o produto não tiver."
        >
          {errors.root?.variants && (
            <div className="mb-4">
              <Alert>{errors.root.variants.message}</Alert>
            </div>
          )}
          <VariantsEditor control={control} register={register} errors={errors} />
        </Card>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <ButtonLink to="/admin/produtos" variant="secondary">
            {isDirty ? 'Cancelar' : 'Voltar'}
          </ButtonLink>
          <Button type="submit" isLoading={saveProduct.isPending}>
            {product ? 'Salvar alterações' : 'Criar produto'}
          </Button>
        </div>
      </form>

      <div className="mt-6 flex flex-col gap-6">
        <Card
          title="Fotos"
          description={
            product ? undefined : 'Crie o produto primeiro; depois você adiciona as fotos.'
          }
        >
          {product && <ImagesManager productId={product.id} images={product.images} />}
        </Card>

        {product && (
          <Card title="Excluir produto">
            <p className="text-sm text-stone-600">
              Apaga o produto, as variações e as fotos. Se quiser só tirar da vitrine, desmarque
              “Produto ativo”.
            </p>
            <Button
              variant="danger"
              className="mt-4"
              onClick={() => {
                deleteProduct.reset();
                setConfirmDelete(true);
              }}
            >
              Excluir produto
            </Button>
          </Card>
        )}
      </div>

      {product && (
        <ConfirmDialog
          open={confirmDelete}
          title={`Excluir "${product.name}"?`}
          confirmLabel="Excluir"
          danger
          isLoading={deleteProduct.isPending}
          onConfirm={() =>
            deleteProduct.mutate(product.id, {
              onSuccess: () => navigate('/admin/produtos', { replace: true }),
            })
          }
          onCancel={() => setConfirmDelete(false)}
        >
          {deleteProduct.error ? (
            <Alert>{deleteProduct.error.message}</Alert>
          ) : (
            'O produto, as variações e as fotos serão apagados. Essa ação não pode ser desfeita.'
          )}
        </ConfirmDialog>
      )}
    </>
  );
}

function Card({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-brand-100 bg-white p-5 sm:p-6">
      <h3 className="text-lg font-bold text-stone-900">{title}</h3>
      {description && <p className="mt-1 text-sm text-stone-600">{description}</p>}
      {children && <div className="mt-5">{children}</div>}
    </section>
  );
}

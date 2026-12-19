import { useId, useState, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useSearchParams } from 'react-router';
import {
  ACCEPTED_IMAGE_TYPES,
  BANNER_LIMITS,
  MAX_IMAGE_SIZE_MB,
  homeBannerSchema,
  type HomeBanner,
  type HomeBannerInput,
} from '@loja/shared';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { CheckboxField } from '../../../components/ui/CheckboxField';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { PageTitle } from '../../../components/ui/PageTitle';
import { SelectField } from '../../../components/ui/SelectField';
import { PageSpinner } from '../../../components/ui/Spinner';
import { TextField } from '../../../components/ui/TextField';
import { ImageIcon, UploadIcon } from '../../../components/ui/icons';
import { showServerErrors } from '../../../lib/form-errors';
import { HomeBannerView } from '../../home/HomeBannerView';
import { FeaturedOrder } from './FeaturedOrder';
import { NewArrivalsEditor } from './NewArrivalsEditor';
import {
  useAdminBanner,
  useAdminCategories,
  useAdminCollections,
  useRemoveBannerImage,
  useSaveBanner,
  useUploadBannerImage,
} from '../use-admin';

const CUSTOM_LINK = 'outro';

/** As partes da página inicial que a vendedora edita, uma por aba (?parte=...). */
const PARTS = [
  { key: 'banner', label: 'Banner' },
  { key: 'destaques', label: 'Destaques' },
  { key: 'novidades', label: 'Novidades' },
] as const;

type PartKey = (typeof PARTS)[number]['key'];

/**
 * /admin/pagina-inicial — o que aparece na página inicial da loja: banner, ordem dos
 * destaques e novidades. Uma aba por parte, para não precisar rolar até achar.
 */
export function BannerPage() {
  const [params, setParams] = useSearchParams();
  const part: PartKey = PARTS.find((p) => p.key === params.get('parte'))?.key ?? 'banner';

  return (
    <div className="flex flex-col gap-6">
      <nav
        aria-label="Partes da página inicial"
        className="flex gap-1 rounded-full bg-brand-50 p-1 self-start max-w-full overflow-x-auto"
      >
        {PARTS.map((p) => (
          <button
            key={p.key}
            type="button"
            aria-current={part === p.key ? 'page' : undefined}
            onClick={() => setParams(p.key === 'banner' ? {} : { parte: p.key }, { replace: true })}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
              part === p.key
                ? 'bg-white text-brand-700 shadow-sm'
                : 'text-stone-600 hover:text-brand-700'
            }`}
          >
            {p.label}
          </button>
        ))}
      </nav>

      {part === 'banner' && <BannerSection />}
      {part === 'destaques' && <FeaturedOrder />}
      {part === 'novidades' && <NewArrivalsEditor />}
    </div>
  );
}

/** Aba "Banner": espera as listas que alimentam os atalhos do link. */
function BannerSection() {
  const banner = useAdminBanner();
  const categories = useAdminCategories();
  const collections = useAdminCollections();

  // Espera as listas para saber se o link salvo é um dos atalhos ou "outra página"
  if (banner.isPending || categories.isPending || collections.isPending) return <PageSpinner />;
  if (banner.isError) return <Alert>Não foi possível carregar o banner. Tente novamente.</Alert>;

  // Atalhos para o link: coleções (campanhas), todos os produtos, menores preços ou uma categoria
  const linkOptions = [
    ...(collections.data ?? []).map((collection) => ({
      value: `/produtos?colecao=${collection.slug}`,
      label: `Coleção: ${collection.name}${collection.isActive ? '' : ' (desligada)'}`,
    })),
    { value: '/produtos', label: 'Todos os produtos' },
    { value: '/produtos?ordem=price_asc', label: 'Produtos pelos menores preços' },
    ...(categories.data ?? []).map((category) => ({
      value: `/produtos?categoria=${category.slug}`,
      label: `Categoria: ${category.name}`,
    })),
  ];
  return <BannerEditor banner={banner.data} linkOptions={linkOptions} />;
}

type LinkOption = { value: string; label: string };

function BannerEditor({ banner, linkOptions }: { banner: HomeBanner; linkOptions: LinkOption[] }) {
  const save = useSaveBanner();
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<HomeBannerInput>({
    resolver: zodResolver(homeBannerSchema),
    defaultValues: {
      enabled: banner.enabled,
      title: banner.title,
      subtitle: banner.subtitle,
      buttonText: banner.buttonText,
      link: banner.link,
    },
  });
  const values = useWatch({ control });

  const [customLink, setCustomLink] = useState(
    () => !linkOptions.some((option) => option.value === banner.link),
  );
  const selectedLink = customLink ? CUSTOM_LINK : (values.link ?? '/produtos');

  const onSubmit = handleSubmit(async (data) => {
    try {
      await save.mutateAsync(data);
    } catch (error) {
      showServerErrors(error, setError);
    }
  });

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Página inicial · Painel admin" />
      <div>
        <h2 className="text-xl font-bold text-stone-900">Banner da página inicial</h2>
        <p className="mt-1 text-sm text-stone-600">
          Uma foto de destaque no topo da loja (ex.: “Coleção de Natal”). Ligado, ele aparece no
          lugar do destaque padrão. Para escolher os produtos em destaque, marque “Destaque na
          página inicial” no{' '}
          <Link to="/admin/produtos" className="font-semibold text-brand-700 hover:underline">
            cadastro do produto
          </Link>
          .
        </p>
      </div>

      <Card title="1. Foto">
        <ImagePicker banner={banner} />
      </Card>

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        <Card title="2. Textos (opcionais)">
          <div className="flex flex-col gap-4">
            <TextField
              label="Título"
              placeholder="Coleção de Natal"
              maxLength={BANNER_LIMITS.title}
              error={errors.title?.message}
              {...register('title')}
            />
            <TextField
              label="Texto"
              placeholder="Peças douradas para brilhar nas festas"
              maxLength={BANNER_LIMITS.subtitle}
              error={errors.subtitle?.message}
              {...register('subtitle')}
            />
            <TextField
              label="Texto do botão"
              placeholder="Ver coleção"
              hint="Deixe em branco para não mostrar botão (o banner inteiro continua clicável)."
              maxLength={BANNER_LIMITS.buttonText}
              error={errors.buttonText?.message}
              {...register('buttonText')}
            />
            <SelectField
              label="Ao clicar, levar para"
              placeholder={null}
              options={[...linkOptions, { value: CUSTOM_LINK, label: 'Outra página da loja…' }]}
              value={selectedLink}
              onChange={(event) => {
                const value = event.target.value;
                setCustomLink(value === CUSTOM_LINK);
                if (value !== CUSTOM_LINK) setValue('link', value, { shouldValidate: true });
              }}
            />
            {customLink ? (
              <TextField
                label="Endereço da página"
                placeholder="/produto/colar-duplo"
                hint="Abra a página na loja e copie o que vem depois do endereço do site, começando com /."
                error={errors.link?.message}
                {...register('link')}
              />
            ) : (
              errors.link && <Alert>{errors.link.message}</Alert>
            )}
          </div>
        </Card>

        <Card title="3. Mostrar na loja">
          <CheckboxField
            label="Mostrar o banner na página inicial"
            description={
              banner.imageUrl
                ? 'Desmarque para voltar ao destaque padrão, sem perder a foto e os textos.'
                : 'Envie a foto primeiro.'
            }
            disabled={!banner.imageUrl}
            {...register('enabled')}
          />
          {errors.enabled && <p className="mt-2 text-sm text-red-700">{errors.enabled.message}</p>}
        </Card>

        {errors.root?.server && <Alert>{errors.root.server.message}</Alert>}
        {save.isSuccess && (
          <Alert variant="success">
            Banner salvo! {values.enabled ? 'Ele já aparece na loja.' : 'Ele está desligado.'}
          </Alert>
        )}
        <Button type="submit" isLoading={isSubmitting} className="sm:self-start">
          Salvar banner
        </Button>
      </form>

      {banner.imageUrl && (
        <Card title="Prévia">
          <HomeBannerView
            preview
            banner={{
              imageUrl: banner.imageUrl,
              title: values.title ?? '',
              subtitle: values.subtitle ?? '',
              buttonText: values.buttonText ?? '',
              link: values.link ?? '/produtos',
            }}
          />
          <p className="mt-3 text-xs text-stone-500">
            No celular a foto aparece mais alta (corte vertical); no computador, mais larga. Deixe o
            mais importante da foto no centro.
          </p>
        </Card>
      )}
    </div>
  );
}

/** Envio, troca e remoção da foto (salvos na hora, à parte dos textos). */
function ImagePicker({ banner }: { banner: HomeBanner }) {
  const upload = useUploadBannerImage();
  const remove = useRemoveBannerImage();
  const [error, setError] = useState<string>();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const inputId = useId();
  const busy = upload.isPending || remove.isPending;

  async function send(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setError(undefined);
    const accepted: readonly string[] = ACCEPTED_IMAGE_TYPES;
    if (!accepted.includes(file.type)) {
      setError(`"${file.name}" não é uma foto JPG, PNG ou WebP.`);
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024) {
      setError(`"${file.name}" tem mais de ${MAX_IMAGE_SIZE_MB} MB.`);
      return;
    }
    try {
      await upload.mutateAsync(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível enviar a foto.');
    }
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="flex aspect-[21/9] w-full shrink-0 items-center justify-center overflow-hidden rounded-xl bg-brand-50 sm:w-64">
        {banner.imageUrl ? (
          <img
            src={banner.imageUrl}
            alt="Foto atual do banner"
            className="size-full object-cover"
          />
        ) : (
          <ImageIcon className="size-8 text-brand-300" />
        )}
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm text-stone-600">
          Use uma foto deitada (horizontal), de preferência com pelo menos 1600 px de largura. JPG,
          PNG ou WebP, até {MAX_IMAGE_SIZE_MB} MB.
        </p>
        <div className="flex flex-wrap gap-2">
          <label
            htmlFor={inputId}
            className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-brand-300 bg-white px-5 text-sm font-semibold text-brand-700 hover:bg-brand-50 ${busy ? 'pointer-events-none opacity-60' : ''}`}
          >
            <UploadIcon className="size-4" />
            {upload.isPending ? 'Enviando…' : banner.imageUrl ? 'Trocar foto' : 'Enviar foto'}
          </label>
          <input
            id={inputId}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES.join(',')}
            className="sr-only"
            disabled={busy}
            onChange={(event) => {
              void send(event.target.files);
              event.target.value = ''; // permite escolher o mesmo arquivo de novo
            }}
          />
          {banner.imageUrl && (
            <Button variant="dangerOutline" disabled={busy} onClick={() => setConfirmRemove(true)}>
              Tirar foto
            </Button>
          )}
        </div>
        {error && <p className="text-sm text-red-700">{error}</p>}
      </div>

      <ConfirmDialog
        open={confirmRemove}
        title="Tirar a foto do banner?"
        confirmLabel="Tirar foto"
        danger
        isLoading={remove.isPending}
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => {
          remove.mutate(undefined, { onSettled: () => setConfirmRemove(false) });
        }}
      >
        <p>Sem foto, o banner sai da loja e volta o destaque padrão. Os textos ficam guardados.</p>
      </ConfirmDialog>
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-brand-100 bg-white p-5 sm:p-6">
      <h3 className="mb-4 font-bold text-stone-900">{title}</h3>
      {children}
    </section>
  );
}

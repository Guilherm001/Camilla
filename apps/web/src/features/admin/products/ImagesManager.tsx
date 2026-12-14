import { useId, useState, type ComponentProps, type DragEvent } from 'react';
import {
  ACCEPTED_IMAGE_TYPES,
  MAX_IMAGE_SIZE_MB,
  MAX_IMAGES_PER_PRODUCT,
  type ProductImage,
} from '@loja/shared';
import { Alert } from '../../../components/ui/Alert';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { Spinner } from '../../../components/ui/Spinner';
import { ArrowLeftIcon, ArrowRightIcon, TrashIcon, UploadIcon } from '../../../components/ui/icons';
import { useDeleteImage, useReorderImages, useUploadImages } from '../use-admin';

/** Igual ao limite da API (MAX_FILES_PER_UPLOAD) */
const MAX_FILES_PER_UPLOAD = 8;

/**
 * Confere os arquivos antes de enviar, para avisar na hora.
 * (A API confere tudo de novo, inclusive se o arquivo é mesmo uma imagem.)
 */
function checkFiles(files: File[], current: number): string | null {
  const free = MAX_IMAGES_PER_PRODUCT - current;
  if (files.length > free) {
    return free === 0
      ? `Este produto já tem o máximo de ${MAX_IMAGES_PER_PRODUCT} fotos.`
      : `Você pode adicionar só mais ${free} foto(s) neste produto.`;
  }
  if (files.length > MAX_FILES_PER_UPLOAD) {
    return `Envie no máximo ${MAX_FILES_PER_UPLOAD} fotos por vez.`;
  }
  const accepted: readonly string[] = ACCEPTED_IMAGE_TYPES;
  const wrongType = files.find((file) => !accepted.includes(file.type));
  if (wrongType) return `"${wrongType.name}" não é uma foto JPG, PNG ou WebP.`;
  const tooBig = files.find((file) => file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024);
  if (tooBig) return `"${tooBig.name}" tem mais de ${MAX_IMAGE_SIZE_MB} MB.`;
  return null;
}

/** Troca dois itens de lugar e devolve uma lista nova. */
function swap<T>(list: T[], from: number, to: number) {
  const next = [...list];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

export function ImagesManager({
  productId,
  images,
}: {
  productId: string;
  images: ProductImage[];
}) {
  const inputId = useId();
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [toDelete, setToDelete] = useState<ProductImage | null>(null);

  const upload = useUploadImages(productId);
  const reorder = useReorderImages(productId);
  const deleteImage = useDeleteImage(productId);
  const busy = upload.isPending || reorder.isPending || deleteImage.isPending;
  const isFull = images.length >= MAX_IMAGES_PER_PRODUCT;

  function send(fileList: FileList | null) {
    const files = Array.from(fileList ?? []);
    if (files.length === 0) return;
    const problem = checkFiles(files, images.length);
    setError(problem);
    if (problem) return;
    upload.mutate(files, { onError: (err) => setError(err.message) });
  }

  function move(index: number, to: number) {
    const ids = swap(
      images.map((image) => image.id),
      index,
      to,
    );
    setError(null);
    reorder.mutate(ids, { onError: (err) => setError(err.message) });
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    if (!busy && !isFull) send(event.dataTransfer.files);
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <Alert>{error}</Alert>}

      {images.length > 0 && (
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {images.map((image, index) => (
            <li key={image.id} className="overflow-hidden rounded-xl border border-stone-200">
              <div className="relative aspect-square bg-brand-50">
                <img src={image.url} alt={`Foto ${index + 1}`} className="size-full object-cover" />
                {index === 0 && (
                  <span className="absolute top-2 left-2 rounded-full bg-brand-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                    Capa
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between p-1">
                <div className="flex">
                  <IconButton
                    label={`Mover foto ${index + 1} para a esquerda`}
                    disabled={busy || index === 0}
                    onClick={() => move(index, index - 1)}
                  >
                    <ArrowLeftIcon className="size-5" />
                  </IconButton>
                  <IconButton
                    label={`Mover foto ${index + 1} para a direita`}
                    disabled={busy || index === images.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    <ArrowRightIcon className="size-5" />
                  </IconButton>
                </div>
                <IconButton
                  label={`Excluir foto ${index + 1}`}
                  disabled={busy}
                  danger
                  onClick={() => {
                    deleteImage.reset();
                    setToDelete(image);
                  }}
                >
                  <TrashIcon className="size-5" />
                </IconButton>
              </div>
            </li>
          ))}
        </ol>
      )}

      {/* Área de envio: clicar abre o seletor de arquivos; também dá para arrastar as fotos */}
      {!isFull && (
        <label
          htmlFor={inputId}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
            dragging ? 'border-brand-500 bg-brand-50' : 'border-brand-200 hover:bg-brand-50/60'
          } ${busy ? 'pointer-events-none opacity-60' : ''} has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-brand-400`}
        >
          {upload.isPending ? (
            <Spinner className="size-6 text-brand-600" />
          ) : (
            <UploadIcon className="size-7 text-brand-500" />
          )}
          <span className="font-semibold text-brand-700">
            {upload.isPending ? 'Enviando fotos...' : 'Escolher fotos ou arrastar para cá'}
          </span>
          <span className="text-xs text-stone-500">
            JPG, PNG ou WebP, até {MAX_IMAGE_SIZE_MB} MB cada. {images.length} de{' '}
            {MAX_IMAGES_PER_PRODUCT} fotos.
          </span>
          <input
            id={inputId}
            type="file"
            multiple
            accept={ACCEPTED_IMAGE_TYPES.join(',')}
            className="sr-only"
            disabled={busy}
            onChange={(event) => {
              send(event.target.files);
              event.target.value = ''; // permite escolher o mesmo arquivo de novo
            }}
          />
        </label>
      )}

      <p className="text-xs text-stone-500">
        A primeira foto é a capa do produto na vitrine. As fotos são convertidas para WebP e
        reduzidas automaticamente, e os dados de localização (GPS) são removidos.
      </p>

      <ConfirmDialog
        open={toDelete !== null}
        title="Excluir esta foto?"
        confirmLabel="Excluir"
        danger
        isLoading={deleteImage.isPending}
        onConfirm={() =>
          toDelete && deleteImage.mutate(toDelete.id, { onSuccess: () => setToDelete(null) })
        }
        onCancel={() => setToDelete(null)}
      >
        {deleteImage.error ? (
          <Alert>{deleteImage.error.message}</Alert>
        ) : (
          'Ela será apagada da loja.'
        )}
      </ConfirmDialog>
    </div>
  );
}

function IconButton({
  label,
  danger = false,
  ...props
}: ComponentProps<'button'> & { label: string; danger?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`flex size-10 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:text-stone-300 disabled:hover:bg-transparent ${
        danger ? 'text-red-700 hover:bg-red-50' : 'text-stone-600 hover:bg-brand-50'
      }`}
      {...props}
    />
  );
}

import { useState } from 'react';
import type { ProductImage } from '@loja/shared';
import { ImageIcon } from '../../../components/ui/icons';

/** Foto grande + miniaturas. Clicar numa miniatura troca a foto grande. */
export function ProductGallery({ images, name }: { images: ProductImage[]; name: string }) {
  const [current, setCurrent] = useState(0);
  const image = images[current] ?? images[0];

  if (!image) {
    return (
      <div className="flex aspect-square items-center justify-center rounded-2xl bg-brand-50">
        <ImageIcon className="size-16 text-brand-200" />
        <span className="sr-only">Produto sem foto</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="aspect-square overflow-hidden rounded-2xl border border-brand-100 bg-brand-50">
        <img
          src={image.url}
          alt={images.length > 1 ? `${name} — foto ${current + 1} de ${images.length}` : name}
          className="size-full object-cover"
        />
      </div>

      {images.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          {images.map((thumb, index) => (
            <li key={thumb.id} className="shrink-0">
              <button
                type="button"
                onClick={() => setCurrent(index)}
                aria-label={`Ver foto ${index + 1}`}
                aria-current={index === current}
                className={`block size-16 overflow-hidden rounded-xl border-2 transition-colors sm:size-20 ${
                  index === current
                    ? 'border-brand-600'
                    : 'border-transparent hover:border-brand-200'
                }`}
              >
                <img src={thumb.url} alt="" className="size-full object-cover" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

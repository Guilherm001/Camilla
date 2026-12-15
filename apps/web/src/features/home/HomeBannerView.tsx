import { Link } from 'react-router';
import type { PublicHomeBanner } from '@loja/shared';
import { ArrowRightIcon } from '../../components/ui/icons';

/**
 * Banner de destaque do topo da página inicial. O banner inteiro é um link (fácil
 * de tocar no celular). O texto fica sobre um degradê escuro na parte de baixo da
 * foto, para dar leitura em qualquer imagem. Também é a prévia no painel.
 */
export function HomeBannerView({
  banner,
  preview = false,
}: {
  banner: PublicHomeBanner;
  /** No painel: sem link e sem o h1 (a página do painel já tem o seu título) */
  preview?: boolean;
}) {
  const hasText = Boolean(banner.title || banner.subtitle || banner.buttonText);
  const Title = preview ? 'p' : 'h1';

  const content = (
    <>
      {/* Sem título no banner, a página ainda precisa de um título principal (leitores de tela e Google) */}
      {!preview && !banner.title && <h1 className="sr-only">Mylla Acessórios</h1>}
      <img
        src={banner.imageUrl}
        // Com texto, ele já descreve o banner; sem texto, a foto precisa de um nome
        alt={hasText ? '' : 'Destaque da loja'}
        className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
        fetchPriority="high"
      />
      {hasText && (
        <div className="relative flex size-full flex-col justify-end bg-linear-to-t from-black/70 via-black/25 to-transparent p-6 text-white sm:p-10">
          {banner.title && (
            <Title className="max-w-2xl text-3xl font-extrabold tracking-tight drop-shadow sm:text-5xl">
              {banner.title}
            </Title>
          )}
          {banner.subtitle && (
            <p className="mt-2 max-w-xl text-base text-white/90 drop-shadow sm:text-lg">
              {banner.subtitle}
            </p>
          )}
          {banner.buttonText && (
            <span className="mt-5 inline-flex min-h-11 w-fit items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-brand-700 shadow-sm transition-colors group-hover:bg-brand-50">
              {banner.buttonText}
              <ArrowRightIcon className="size-4" />
            </span>
          )}
        </div>
      )}
    </>
  );

  const frame =
    'group relative block aspect-[4/3] w-full overflow-hidden rounded-3xl bg-brand-100 sm:aspect-[21/9]';

  return (
    <section className={preview ? '' : 'mx-auto w-full max-w-6xl px-4 pt-4 pb-10 sm:pt-6 sm:pb-14'}>
      {preview ? (
        <div className={frame}>{content}</div>
      ) : (
        <Link to={banner.link} className={frame}>
          {content}
        </Link>
      )}
    </section>
  );
}

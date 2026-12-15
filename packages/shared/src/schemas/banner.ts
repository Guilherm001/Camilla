import { z } from 'zod';

// Banner de destaque da página inicial, editado no painel.

export const BANNER_LIMITS = { title: 60, subtitle: 160, buttonText: 30, link: 200 } as const;

const text = (max: number, label: string) =>
  z.string().trim().max(max, `${label}: máximo de ${max} caracteres`).default('');

/**
 * Para onde o banner leva. Sempre uma página da PRÓPRIA loja, começando com "/"
 * (ex.: /produtos?categoria=colares): assim ninguém transforma o banner num link
 * para um site falso. "//site.com" também é barrado (o navegador o trata como externo).
 */
export const bannerLinkSchema = z
  .string({ error: 'Informe o link' })
  .trim()
  .max(BANNER_LIMITS.link, `Link: máximo de ${BANNER_LIMITS.link} caracteres`)
  .regex(/^\/(?![/\\])\S*$/, 'Use um endereço da loja começando com "/", ex.: /produtos');

export const homeBannerSchema = z.object({
  enabled: z.boolean(),
  title: text(BANNER_LIMITS.title, 'Título'),
  subtitle: text(BANNER_LIMITS.subtitle, 'Texto'),
  buttonText: text(BANNER_LIMITS.buttonText, 'Botão'),
  link: bannerLinkSchema,
});

export type HomeBannerInput = z.input<typeof homeBannerSchema>;
export type HomeBannerData = z.output<typeof homeBannerSchema>;

/** O banner como o painel vê (inclui a foto, enviada à parte). */
export type HomeBanner = HomeBannerData & { imageUrl: string | null; updatedAt: string | null };

/** O banner como a loja mostra: só quando está ligado e tem foto. */
export type PublicHomeBanner = Omit<HomeBanner, 'enabled' | 'updatedAt'> & { imageUrl: string };

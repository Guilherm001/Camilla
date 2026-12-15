import { prisma } from './lib/prisma.js';
import { escapeHtml } from './lib/html.js';

// "Prévia" dos links (WhatsApp, Instagram, Facebook, Telegram...).
//
// Esses aplicativos NÃO rodam o JavaScript do site: leem só o HTML que chega
// do servidor. Como o site é React, sem isto todo link mostraria a mesma coisa.
// Então, antes de entregar o index.html, a API escreve nele o título, a descrição
// e a foto da página aberta — ex.: no link de um produto, o nome, o preço e a foto.

export const SITE_NAME = 'Mylla Acessórios';
export const DEFAULT_DESCRIPTION =
  'Colares, brincos, anéis e pulseiras exclusivos. Compre online na Mylla Acessórios.';
/** Imagem padrão (apps/web/public/compartilhar.jpg), 1200 x 630 */
const DEFAULT_IMAGE = { path: '/compartilhar.jpg', width: 1200, height: 630 };

export type PageMeta = {
  title: string;
  description: string;
  /** Endereço completo da página */
  url: string;
  image: { url: string; width?: number; height?: number; alt: string };
  type: 'website' | 'product';
  /** Só em produto: preço que a cliente paga */
  priceCents?: number;
  /** Páginas pessoais (conta, sacola, painel): buscadores não devem guardar */
  noindex?: boolean;
};

/** Páginas que não fazem sentido no Google (são de cada pessoa ou do painel). */
const PRIVATE_PREFIXES = [
  '/admin',
  '/minha-conta',
  '/finalizar',
  '/pedido-confirmado',
  '/sacola',
  '/entrar',
  '/cadastro',
  '/esqueci-senha',
  '/redefinir-senha',
];

const isPrivate = (pathname: string) =>
  PRIVATE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
/** "R$ 38,00" (com espaço comum: alguns aplicativos mostram o espaço especial errado) */
export const formatPrice = (cents: number) => money.format(cents / 100).replace(/\s/g, ' ');

/** Texto corrido, sem quebras, cortado numa palavra inteira. */
export function summarize(text: string, max = 150) {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s.,;:!-]+$/, '')}…`;
}

/**
 * Foto do produto no tamanho que os aplicativos preferem (1200 x 630, JPG leve).
 * No Cloudinary, isso é feito pelo próprio endereço da imagem: a foto inteira fica
 * centralizada sobre o rosa claro da loja, sem cortar o produto.
 */
export function shareImageUrl(url: string, origin: string) {
  const cloudinary = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/.exec(url);
  if (cloudinary) {
    return {
      url: `${cloudinary[1]}c_pad,b_rgb:fdf2f6,w_1200,h_630,f_jpg,q_auto/${cloudinary[2]}`,
      width: 1200,
      height: 630,
    };
  }
  // WhatsApp e Instagram não mostram SVG (as fotos de exemplo do seed): usa a padrão
  if (/\.svg(?:[?#]|$)/i.test(url)) return null;
  // Fotos na pasta local (desenvolvimento): endereço completo, tamanho original
  return { url: new URL(url, origin).toString() };
}

function defaultMeta(origin: string, pathname: string, title = SITE_NAME): PageMeta {
  return {
    title,
    description: DEFAULT_DESCRIPTION,
    url: new URL(pathname, origin).toString(),
    image: {
      url: new URL(DEFAULT_IMAGE.path, origin).toString(),
      width: DEFAULT_IMAGE.width,
      height: DEFAULT_IMAGE.height,
      alt: SITE_NAME,
    },
    type: 'website',
    noindex: isPrivate(pathname),
  };
}

/** O que mostrar na prévia de cada página. Qualquer problema: a prévia padrão. */
export async function resolvePageMeta(
  pathname: string,
  query: URLSearchParams,
  origin: string,
): Promise<PageMeta> {
  const productSlug = /^\/produto\/([^/]+)\/?$/.exec(pathname)?.[1];
  if (productSlug) {
    const product = await prisma.product.findFirst({
      where: { slug: decodeURIComponent(productSlug), isActive: true },
      select: {
        name: true,
        slug: true,
        description: true,
        salePriceCents: true,
        category: { select: { name: true } },
        images: {
          select: { url: true, alt: true },
          orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
          take: 1,
        },
      },
    });
    if (!product) return defaultMeta(origin, pathname);

    const price = formatPrice(product.salePriceCents);
    const about = summarize(product.description) || product.category.name;
    const photo = product.images[0];
    const photoImage = photo ? shareImageUrl(photo.url, origin) : null;
    const fallback = defaultMeta(origin, pathname);
    return {
      title: `${product.name} | ${SITE_NAME}`,
      description: `${price} · ${about}`,
      url: new URL(`/produto/${product.slug}`, origin).toString(),
      image: photoImage ? { ...photoImage, alt: photo!.alt || product.name } : fallback.image,
      type: 'product',
      priceCents: product.salePriceCents,
    };
  }

  if (pathname === '/produtos' || pathname === '/produtos/') {
    const categorySlug = query.get('categoria');
    const category = categorySlug
      ? await prisma.category.findUnique({ where: { slug: categorySlug }, select: { name: true } })
      : null;
    const meta = defaultMeta(origin, '/produtos', `${category?.name ?? 'Produtos'} | ${SITE_NAME}`);
    if (category) meta.url = `${meta.url}?categoria=${encodeURIComponent(categorySlug!)}`;
    return meta;
  }

  return defaultMeta(origin, pathname);
}

/** As tags do <head> (tudo escapado: nome e descrição vêm do painel). */
export function renderMeta(meta: PageMeta) {
  const tag = (attr: 'name' | 'property', key: string, value: string | number | undefined) =>
    value === undefined || value === ''
      ? []
      : [`<meta ${attr}="${key}" content="${escapeHtml(String(value))}" />`];

  return [
    `<title>${escapeHtml(meta.title)}</title>`,
    ...tag('name', 'description', meta.description),
    ...(meta.noindex ? tag('name', 'robots', 'noindex') : []),
    ...(meta.noindex ? [] : [`<link rel="canonical" href="${escapeHtml(meta.url)}" />`]),
    ...tag('property', 'og:site_name', SITE_NAME),
    ...tag('property', 'og:locale', 'pt_BR'),
    ...tag('property', 'og:type', meta.type),
    ...tag('property', 'og:title', meta.title),
    ...tag('property', 'og:description', meta.description),
    ...tag('property', 'og:url', meta.url),
    ...tag('property', 'og:image', meta.image.url),
    ...tag('property', 'og:image:width', meta.image.width),
    ...tag('property', 'og:image:height', meta.image.height),
    ...tag('property', 'og:image:alt', meta.image.alt),
    ...(meta.priceCents === undefined
      ? []
      : [
          ...tag('property', 'product:price:amount', (meta.priceCents / 100).toFixed(2)),
          ...tag('property', 'product:price:currency', 'BRL'),
        ]),
    ...tag('name', 'twitter:card', 'summary_large_image'),
  ].join('\n    ');
}

/** Troca o trecho entre <!-- meta:inicio --> e <!-- meta:fim --> do index.html. */
export function injectMeta(html: string, meta: PageMeta) {
  return html.replace(
    /<!-- meta:inicio -->[\s\S]*?<!-- meta:fim -->/,
    // Função (e não texto): assim um "$" no nome ou na descrição não vira comando especial
    () => `<!-- meta:inicio -->\n    ${renderMeta(meta)}\n    <!-- meta:fim -->`,
  );
}

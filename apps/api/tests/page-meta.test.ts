import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_DESCRIPTION,
  formatPrice,
  injectMeta,
  renderMeta,
  resolvePageMeta,
  shareImageUrl,
  summarize,
} from '../src/page-meta.js';
import { prisma, resetDatabase } from './helpers.js';

const ORIGIN = 'https://mylla.exemplo.com';

/** Só o que os testes leem dos dados para o Google */
type ProductLd = { offers: { availability: string } };
const CLOUDINARY = 'https://res.cloudinary.com/demo/image/upload/v1/mylla/products/colar.webp';

const meta = (path: string, query = '') =>
  resolvePageMeta(path, new URLSearchParams(query), ORIGIN);

async function createProduct(
  data: { isActive?: boolean; withImage?: boolean; stock?: number } = {},
) {
  const category = await prisma.category.create({ data: { name: 'Colares ✨', slug: 'colares' } });
  return prisma.product.create({
    data: {
      name: 'Colar duplo 💛',
      slug: 'colar-duplo',
      description: 'Folheado a ouro 18K,\n\ncom dupla camada de verniz.',
      priceCents: 4500,
      promoPriceCents: 3800,
      salePriceCents: 3800,
      isActive: data.isActive ?? true,
      categoryId: category.id,
      variants: {
        create: [
          { sku: 'COL-DUP-DOU', color: 'Dourado', stock: data.stock ?? 3 },
          { sku: 'COL-DUP-OFF', color: 'Prata', stock: 9, isActive: false },
        ],
      },
      images:
        data.withImage === false
          ? undefined
          : {
              create: [
                { url: `${CLOUDINARY}?segunda`, position: 1 },
                { url: CLOUDINARY, alt: 'Colar no pescoço', position: 0 },
              ],
            },
    },
  });
}

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('resolvePageMeta', () => {
  it('produto: nome, preço que a cliente paga, descrição e a foto de capa', async () => {
    await createProduct();
    const m = await meta('/produto/colar-duplo');

    expect(m).toMatchObject({
      title: 'Colar duplo 💛 | Mylla Acessórios',
      description: 'R$ 38,00 · Folheado a ouro 18K, com dupla camada de verniz.',
      url: `${ORIGIN}/produto/colar-duplo`,
      type: 'product',
      priceCents: 3800,
    });
    expect(m.noindex).toBeFalsy();
    expect(m.image).toEqual({
      url: 'https://res.cloudinary.com/demo/image/upload/c_pad,b_rgb:fdf2f6,w_1200,h_630,f_jpg,q_auto/v1/mylla/products/colar.webp',
      width: 1200,
      height: 630,
      alt: 'Colar no pescoço',
    });
  });

  it('produto sem foto usa a imagem padrão da loja', async () => {
    await createProduct({ withImage: false });
    const m = await meta('/produto/colar-duplo');
    expect(m.image.url).toBe(`${ORIGIN}/compartilhar.jpg`);
    expect(m.title).toMatch(/^Colar duplo/);
  });

  it('produto desativado ou inexistente: prévia padrão, 404 e fora do Google', async () => {
    await createProduct({ isActive: false });
    for (const path of ['/produto/colar-duplo', '/produto/nao-existe']) {
      const m = await meta(path);
      expect(m.title).toBe('Mylla Acessórios');
      expect(m.description).toBe(DEFAULT_DESCRIPTION);
      expect(m.status).toBe(404);
      expect(m.noindex).toBe(true);
    }
  });

  it('produto: dados para o Google com preço, estoque e fotos originais', async () => {
    await createProduct();
    const [data] = (await meta('/produto/colar-duplo')).jsonLd as ProductLd[];
    expect(data).toMatchObject({
      '@type': 'Product',
      name: 'Colar duplo 💛',
      description: 'Folheado a ouro 18K, com dupla camada de verniz.',
      brand: { name: 'Mylla Acessórios' },
      image: [CLOUDINARY, `${CLOUDINARY}?segunda`],
      offers: {
        price: '38.00',
        priceCurrency: 'BRL',
        availability: 'https://schema.org/InStock',
        url: `${ORIGIN}/produto/colar-duplo`,
      },
    });
  });

  it('sem estoque nas variações ativas: "esgotado" para o Google', async () => {
    await createProduct({ stock: 0 });
    const [data] = (await meta('/produto/colar-duplo')).jsonLd as ProductLd[];
    expect(data!.offers.availability).toBe('https://schema.org/OutOfStock');
  });

  it('página inicial com banner ligado: a prévia usa a foto e o título da campanha', async () => {
    await prisma.homeBanner.create({
      data: { enabled: true, imageUrl: CLOUDINARY, title: 'Coleção de Natal' },
    });
    const m = await meta('/');
    expect(m.image.url).toContain('/upload/c_pad,b_rgb:fdf2f6,w_1200,h_630');
    expect(m.image.alt).toBe('Coleção de Natal');
    expect(m.description).toBe(`Coleção de Natal. ${DEFAULT_DESCRIPTION}`);

    await prisma.homeBanner.update({ where: { id: 1 }, data: { enabled: false } });
    expect((await meta('/')).image.url).toBe(`${ORIGIN}/compartilhar.jpg`);
  });

  it('página inicial diz ao Google quem é a loja', async () => {
    const m = await meta('/');
    expect(m.jsonLd?.map((d) => (d as { '@type': string })['@type'])).toEqual([
      'WebSite',
      'OnlineStore',
    ]);
    expect((await meta('/produtos')).jsonLd).toBeUndefined();
  });

  it('vitrine com categoria mostra o nome da categoria', async () => {
    await createProduct();
    expect((await meta('/produtos', 'categoria=colares')).title).toBe(
      'Colares ✨ | Mylla Acessórios',
    );
    expect((await meta('/produtos', 'categoria=colares')).url).toBe(
      `${ORIGIN}/produtos?categoria=colares`,
    );
    expect((await meta('/produtos')).title).toBe('Produtos | Mylla Acessórios');
    expect((await meta('/produtos', 'categoria=sumiu')).title).toBe('Produtos | Mylla Acessórios');
  });

  it('páginas pessoais e do painel pedem para não aparecer no Google', async () => {
    for (const path of ['/minha-conta/pedidos/1001', '/admin', '/sacola', '/entrar']) {
      expect((await meta(path)).noindex, path).toBe(true);
    }
    expect((await meta('/')).noindex).toBe(false);
    expect((await meta('/privacidade')).noindex).toBe(false);
  });
});

describe('montagem das tags', () => {
  it('escapa o que vem do painel e troca só o trecho marcado', async () => {
    const html =
      '<head><meta charset="UTF-8" /><!-- meta:inicio --><title>velho</title><!-- meta:fim --></head>';
    const result = injectMeta(html, {
      title: 'Brinco "Lua" <b>novo</b> $& $1',
      description: 'R$ 10,00 · <script>alert(1)</script>',
      url: `${ORIGIN}/produto/x`,
      image: { url: `${ORIGIN}/compartilhar.jpg`, alt: 'Brinco' },
      type: 'product',
      priceCents: 1000,
    });

    expect(result).toContain('<meta charset="UTF-8" />');
    expect(result).not.toContain('velho');
    expect(result).toContain(
      '<title>Brinco &quot;Lua&quot; &lt;b&gt;novo&lt;/b&gt; $&amp; $1</title>',
    );
    expect(result).not.toContain('<script>');
    expect(result).toContain('<meta property="product:price:amount" content="10.00" />');
    expect(result).toContain(`<link rel="canonical" href="${ORIGIN}/produto/x" />`);
    expect(result).not.toContain('og:image:width'); // tamanho desconhecido: não inventa
  });

  it('dados para o Google: um nome com </script> não fecha a tag', () => {
    const tags = renderMeta({
      title: 'x',
      description: 'y',
      url: `${ORIGIN}/produto/x`,
      image: { url: `${ORIGIN}/compartilhar.jpg`, alt: 'x' },
      type: 'product',
      jsonLd: [{ name: 'Brinco </script><script>alert(1)</script>' }],
      googleSiteVerification: 'codigo-do-google-123',
    });
    expect(tags).toContain('<script type="application/ld+json">{"name":"Brinco \\u003c/script>');
    expect(tags.match(/<script/g)).toHaveLength(1);
    expect(tags).toContain(
      '<meta name="google-site-verification" content="codigo-do-google-123" />',
    );
  });

  it('página pessoal: noindex e sem endereço oficial', () => {
    const tags = renderMeta({
      title: 'Mylla Acessórios',
      description: DEFAULT_DESCRIPTION,
      url: `${ORIGIN}/sacola`,
      image: { url: `${ORIGIN}/compartilhar.jpg`, alt: 'Mylla' },
      type: 'website',
      noindex: true,
    });
    expect(tags).toContain('<meta name="robots" content="noindex" />');
    expect(tags).not.toContain('canonical');
  });
});

describe('ajudantes', () => {
  it('formatPrice usa espaço comum', () => {
    expect(formatPrice(3800)).toBe('R$ 38,00');
    expect(formatPrice(123456)).toBe('R$ 1.234,56');
  });

  it('summarize junta as linhas e corta numa palavra inteira', () => {
    expect(summarize('  curto\n\ntexto ')).toBe('curto texto');
    const long = summarize('palavra '.repeat(40), 50);
    expect(long.length).toBeLessThanOrEqual(51);
    expect(long).toMatch(/palavra…$/);
  });

  it('foto local vira endereço completo; Cloudinary ganha o tamanho da prévia', () => {
    expect(shareImageUrl('/uploads/products/a.webp', ORIGIN)).toEqual({
      url: `${ORIGIN}/uploads/products/a.webp`,
    });
    expect(shareImageUrl('/uploads/seed/a.svg', ORIGIN)).toBeNull();
    expect(shareImageUrl(CLOUDINARY, ORIGIN)?.url).toContain('/upload/c_pad,b_rgb:fdf2f6,w_1200');
  });
});

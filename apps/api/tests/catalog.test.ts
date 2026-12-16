import { existsSync } from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import sharp from 'sharp';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { loggedAgent, prisma, resetDatabase } from './helpers.js';
import { TEST_UPLOADS_DIR } from './test-env.js';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

const asAdmin = async () => (await loggedAgent('admin@exemplo.com', 'ADMIN')).agent;

async function createCategory(agent: request.Agent, name = 'Anéis') {
  const res = await agent.post('/api/admin/categories').send({ name });
  expect(res.status).toBe(201);
  return res.body.category as { id: string; slug: string };
}

function productBody(categoryId: string, overrides: Record<string, unknown> = {}) {
  return {
    name: 'Anel Solitário',
    description: 'Anel com zircônia.',
    priceCents: 4990,
    promoPriceCents: null,
    categoryId,
    isActive: true,
    variants: [
      { color: 'Dourado', size: '16', stock: 5 },
      { color: 'Prateado', size: '16', stock: 0 },
    ],
    ...overrides,
  };
}

async function createProduct(agent: request.Agent, categoryId: string, overrides = {}) {
  const res = await agent.post('/api/admin/products').send(productBody(categoryId, overrides));
  expect(res.status).toBe(201);
  return res.body.product as {
    id: string;
    slug: string;
    variants: { id: string; sku: string; color: string | null; stock: number }[];
  };
}

/** Gera uma imagem PNG de verdade para os testes de upload. */
const pngImage = (width = 2000, height = 1500) =>
  sharp({ create: { width, height, channels: 3, background: '#e8869f' } })
    .png()
    .toBuffer();

const localPath = (url: string) => path.join(TEST_UPLOADS_DIR, url.replace('/uploads/', ''));

// ---------------------------------------------------------------------------

describe('proteção das rotas de admin', () => {
  it('cliente recebe 403 e visitante recebe 401', async () => {
    const { agent: customer } = await loggedAgent('cliente@exemplo.com');

    expect((await customer.get('/api/admin/products')).status).toBe(403);
    expect((await customer.post('/api/admin/categories').send({ name: 'X' })).status).toBe(403);
    expect((await request(app).get('/api/admin/categories')).status).toBe(401);
  });
});

describe('categorias (admin)', () => {
  it('cria com slug sem acentos e recusa nome repetido', async () => {
    const admin = await asAdmin();
    const category = await createCategory(admin, 'Anéis & Alianças');
    expect(category.slug).toBe('aneis-aliancas');

    const duplicate = await admin.post('/api/admin/categories').send({ name: 'Anéis & Alianças' });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.fields.name).toBeDefined();
  });

  it('nome repetido ignora maiúsculas e acentos (ao criar e ao renomear)', async () => {
    const admin = await asAdmin();
    await createCategory(admin, 'Anéis');
    for (const name of ['anéis', 'ANEIS', ' Aneis ']) {
      const res = await admin.post('/api/admin/categories').send({ name });
      expect(res.status, name).toBe(409);
    }

    const brincos = await createCategory(admin, 'Brincos');
    const rename = await admin.put(`/api/admin/categories/${brincos.id}`).send({ name: 'aneis' });
    expect(rename.status).toBe(409);
    expect(await prisma.category.count()).toBe(2);
  });

  it('renomear atualiza o slug', async () => {
    const admin = await asAdmin();
    const category = await createCategory(admin, 'Aneis');
    const res = await admin.put(`/api/admin/categories/${category.id}`).send({ name: 'Anéis' });
    expect(res.body.category).toMatchObject({ name: 'Anéis', slug: 'aneis' });
  });

  it('não apaga categoria com produtos', async () => {
    const admin = await asAdmin();
    const category = await createCategory(admin);
    await createProduct(admin, category.id);

    const res = await admin.delete(`/api/admin/categories/${category.id}`);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toContain('1 produto');
  });

  it('apaga categoria vazia', async () => {
    const admin = await asAdmin();
    const category = await createCategory(admin);
    expect((await admin.delete(`/api/admin/categories/${category.id}`)).status).toBe(204);
  });
});

describe('produtos (admin)', () => {
  it('cria com slug, SKUs gerados e preço de venda', async () => {
    const admin = await asAdmin();
    const category = await createCategory(admin);

    const product = await createProduct(admin, category.id, { promoPriceCents: 3990 });

    expect(product.slug).toBe('anel-solitario');
    expect(product.variants.map((v) => v.sku)).toEqual(['ANE-SOL-DOUR-16', 'ANE-SOL-PRAT-16']);
    const saved = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(saved.salePriceCents).toBe(3990);

    // mesmo nome -> slug e SKUs não colidem
    const second = await createProduct(admin, category.id);
    expect(second.slug).toBe('anel-solitario-2');
    expect(second.variants[0]!.sku).not.toBe(product.variants[0]!.sku);
  });

  it('valida preço promocional, variações repetidas e categoria', async () => {
    const admin = await asAdmin();
    const category = await createCategory(admin);

    const promo = await admin
      .post('/api/admin/products')
      .send(productBody(category.id, { promoPriceCents: 4990 }));
    expect(promo.status).toBe(400);
    expect(promo.body.error.fields.promoPriceCents).toBeDefined();

    const duplicated = await admin.post('/api/admin/products').send(
      productBody(category.id, {
        variants: [
          { color: 'Dourado', stock: 1 },
          { color: 'dourado', stock: 2 },
        ],
      }),
    );
    expect(duplicated.status).toBe(400);
    expect(duplicated.body.error.fields.variants).toBeDefined();

    const noCategory = await admin
      .post('/api/admin/products')
      .send(productBody('00000000-0000-4000-8000-000000000000'));
    expect(noCategory.status).toBe(400);
    expect(noCategory.body.error.fields.categoryId).toBeDefined();
  });

  it('guarda o peso do produto (50 g se não informado) e valida o valor', async () => {
    const admin = await asAdmin();
    const category = await createCategory(admin);
    const weightOf = async (id: string) =>
      (await admin.get(`/api/admin/products/${id}`)).body.product.weightGrams;

    const standard = await createProduct(admin, category.id);
    expect(await weightOf(standard.id)).toBe(50);
    const heavy = await createProduct(admin, category.id, { name: 'Colar', weightGrams: 120 });
    expect(await weightOf(heavy.id)).toBe(120);

    for (const weightGrams of [0, 1.5, 5001]) {
      const res = await admin
        .post('/api/admin/products')
        .send(productBody(category.id, { name: 'Pulseira', weightGrams }));
      expect(res.status).toBe(400);
      expect(res.body.error.fields.weightGrams).toBeDefined();
    }
  });

  it('recusa SKU que já é de outro produto', async () => {
    const admin = await asAdmin();
    const category = await createCategory(admin);
    const first = await createProduct(admin, category.id);

    const res = await admin.post('/api/admin/products').send(
      productBody(category.id, {
        name: 'Outro',
        variants: [{ sku: first.variants[0]!.sku, stock: 1 }],
      }),
    );
    expect(res.status).toBe(409);
  });

  it('edita: atualiza, cria e remove variações numa só chamada', async () => {
    const admin = await asAdmin();
    const category = await createCategory(admin);
    const product = await createProduct(admin, category.id);
    const [dourado] = product.variants;

    const res = await admin.put(`/api/admin/products/${product.id}`).send(
      productBody(category.id, {
        name: 'Anel Solitário Novo',
        variants: [
          { id: dourado!.id, color: 'Dourado', size: '16', stock: 9 }, // atualiza (sem SKU: mantém)
          { color: 'Rosé', size: '18', stock: 2 }, // cria
          // "Prateado 16" não foi enviada: é removida
        ],
      }),
    );

    expect(res.status).toBe(200);
    expect(res.body.product.slug).toBe('anel-solitario'); // slug não muda ao renomear
    expect(res.body.product.variants).toEqual([
      expect.objectContaining({ id: dourado!.id, sku: dourado!.sku, stock: 9 }),
      expect.objectContaining({ color: 'Rosé', sku: 'ANE-SOL-ROSE-18' }),
    ]);
  });

  it('não aceita variação de outro produto na edição', async () => {
    const admin = await asAdmin();
    const category = await createCategory(admin);
    const a = await createProduct(admin, category.id);
    const b = await createProduct(admin, category.id);

    const res = await admin
      .put(`/api/admin/products/${a.id}`)
      .send(productBody(category.id, { variants: [{ id: b.variants[0]!.id, stock: 1 }] }));
    expect(res.status).toBe(400);
  });

  it('lista com inativos, filtro de status e busca por SKU', async () => {
    const admin = await asAdmin();
    const category = await createCategory(admin);
    await createProduct(admin, category.id);
    await createProduct(admin, category.id, { name: 'Brinco Oculto', isActive: false });

    const all = await admin.get('/api/admin/products');
    expect(all.body.total).toBe(2);
    expect(all.body.items[0]).toMatchObject({ totalStock: 5, variantCount: 2 });

    const inactive = await admin.get('/api/admin/products?status=inactive');
    expect(inactive.body.items.map((p: { name: string }) => p.name)).toEqual(['Brinco Oculto']);

    const bySku = await admin.get('/api/admin/products?search=ane-sol-prat');
    expect(bySku.body.total).toBe(1);
  });

  it('exclui o produto e os arquivos das fotos', async () => {
    const admin = await asAdmin();
    const category = await createCategory(admin);
    const product = await createProduct(admin, category.id);
    const upload = await admin
      .post(`/api/admin/products/${product.id}/images`)
      .attach('images', await pngImage(), 'foto.png');
    const file = localPath(upload.body.images[0].url);
    expect(existsSync(file)).toBe(true);

    expect((await admin.delete(`/api/admin/products/${product.id}`)).status).toBe(204);
    expect(existsSync(file)).toBe(false);
    expect(await prisma.productVariant.count()).toBe(0);
  });
});

describe('fotos dos produtos (admin)', () => {
  it('converte para WebP, reduz para 1200px e remove metadados (EXIF)', async () => {
    const admin = await asAdmin();
    const category = await createCategory(admin);
    const product = await createProduct(admin, category.id);
    const jpegWithExif = await sharp({
      create: { width: 3000, height: 2000, channels: 3, background: '#fff' },
    })
      .jpeg()
      .withExif({ IFD0: { Artist: 'Localização secreta' } })
      .toBuffer();
    expect((await sharp(jpegWithExif).metadata()).exif).toBeDefined();

    const res = await admin
      .post(`/api/admin/products/${product.id}/images`)
      .attach('images', jpegWithExif, 'celular.jpg')
      .attach('images', await pngImage(400, 400), 'pequena.png');

    expect(res.status).toBe(201);
    expect(res.body.images).toHaveLength(2);
    const [big, small] = res.body.images as { url: string; alt: string }[];
    expect(big!.url).toMatch(/^\/uploads\/products\/[0-9a-f-]+\.webp$/);
    expect(big!.alt).toBe('Anel Solitário');

    const bigMeta = await sharp(localPath(big!.url)).metadata();
    expect(bigMeta).toMatchObject({ format: 'webp', width: 1200, height: 800 });
    expect(bigMeta.exif).toBeUndefined();
    // imagem menor que 1200px não é ampliada
    expect(await sharp(localPath(small!.url)).metadata()).toMatchObject({ width: 400 });

    // e o arquivo é servido em /uploads
    const served = await request(app).get(big!.url);
    expect(served.status).toBe(200);
    expect(served.headers['content-type']).toBe('image/webp');
  });

  it('recusa arquivo que finge ser imagem', async () => {
    const admin = await asAdmin();
    const category = await createCategory(admin);
    const product = await createProduct(admin, category.id);

    const res = await admin
      .post(`/api/admin/products/${product.id}/images`)
      .attach('images', Buffer.from('<script>alert(1)</script>'), {
        filename: 'foto.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('não é uma imagem válida');
    expect(await prisma.productImage.count()).toBe(0);
  });

  it('recusa tipo não permitido (ex.: SVG)', async () => {
    const admin = await asAdmin();
    const category = await createCategory(admin);
    const product = await createProduct(admin, category.id);

    const res = await admin
      .post(`/api/admin/products/${product.id}/images`)
      .attach('images', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), {
        filename: 'logo.svg',
        contentType: 'image/svg+xml',
      });
    expect(res.status).toBe(400);
  });

  it('recusa foto acima de 5 MB', async () => {
    const admin = await asAdmin();
    const category = await createCategory(admin);
    const product = await createProduct(admin, category.id);

    const res = await admin
      .post(`/api/admin/products/${product.id}/images`)
      .attach('images', Buffer.alloc(6 * 1024 * 1024), {
        filename: 'enorme.jpg',
        contentType: 'image/jpeg',
      });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Cada foto pode ter no máximo 5 MB');
  });

  it('limita a 10 fotos por produto', async () => {
    const admin = await asAdmin();
    const category = await createCategory(admin);
    const product = await createProduct(admin, category.id);
    await prisma.productImage.createMany({
      data: Array.from({ length: 9 }, (_, i) => ({
        productId: product.id,
        url: `/uploads/x${i}.webp`,
        position: i,
      })),
    });

    const res = await admin
      .post(`/api/admin/products/${product.id}/images`)
      .attach('images', await pngImage(100, 100), 'a.png')
      .attach('images', await pngImage(100, 100), 'b.png');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('no máximo 10 fotos');
  });

  it('reordena (a primeira vira capa) e apaga foto', async () => {
    const admin = await asAdmin();
    const category = await createCategory(admin);
    const product = await createProduct(admin, category.id);
    const upload = await admin
      .post(`/api/admin/products/${product.id}/images`)
      .attach('images', await pngImage(100, 100), 'a.png')
      .attach('images', await pngImage(100, 100), 'b.png');
    const [a, b] = upload.body.images as { id: string; url: string }[];

    const reordered = await admin
      .put(`/api/admin/products/${product.id}/images/order`)
      .send({ imageIds: [b!.id, a!.id] });
    expect(reordered.body.images.map((i: { id: string }) => i.id)).toEqual([b!.id, a!.id]);

    const incomplete = await admin
      .put(`/api/admin/products/${product.id}/images/order`)
      .send({ imageIds: [b!.id] });
    expect(incomplete.status).toBe(400);

    const removed = await admin.delete(`/api/admin/products/${product.id}/images/${b!.id}`);
    expect(removed.body.images.map((i: { id: string }) => i.id)).toEqual([a!.id]);
    expect(existsSync(localPath(b!.url))).toBe(false);
  });
});

describe('vitrine (público)', () => {
  async function seedCatalog() {
    const admin = await asAdmin();
    const aneis = await createCategory(admin, 'Anéis');
    const colares = await createCategory(admin, 'Colares');
    await createProduct(admin, aneis.id, { name: 'Anel Barato', priceCents: 2000 });
    await createProduct(admin, aneis.id, {
      name: 'Anel em Promoção',
      priceCents: 9000,
      promoPriceCents: 1500,
    });
    await createProduct(admin, colares.id, {
      name: 'Colar Pérola',
      description: 'Colar delicado.',
      priceCents: 5000,
      variants: [{ stock: 0 }],
    });
    await createProduct(admin, colares.id, { name: 'Colar Inativo', isActive: false });
  }

  it('lista só produtos ativos, com capa e disponibilidade', async () => {
    await seedCatalog();
    const res = await request(app).get('/api/products');

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(3);
    const colar = res.body.items.find((p: { name: string }) => p.name === 'Colar Pérola');
    expect(colar).toMatchObject({ inStock: false, image: null, category: { slug: 'colares' } });
  });

  it('filtra por categoria e busca sem diferenciar maiúsculas', async () => {
    await seedCatalog();

    const byCategory = await request(app).get('/api/products?category=colares');
    expect(byCategory.body.items.map((p: { name: string }) => p.name)).toEqual(['Colar Pérola']);

    const search = await request(app).get('/api/products?search=ANEL');
    expect(search.body.total).toBe(2);
  });

  it('ordena pelo preço que o cliente paga (considerando promoção)', async () => {
    await seedCatalog();
    const res = await request(app).get('/api/products?sort=price_asc');
    expect(res.body.items.map((p: { name: string }) => p.name)).toEqual([
      'Anel em Promoção', // R$ 15,00
      'Anel Barato', // R$ 20,00
      'Colar Pérola', // R$ 50,00
    ]);
  });

  it('pagina os resultados e ignora parâmetros inválidos', async () => {
    await seedCatalog();
    const page2 = await request(app).get('/api/products?pageSize=2&page=2&sort=name');
    expect(page2.body).toMatchObject({ page: 2, pageSize: 2, total: 3, totalPages: 2 });
    expect(page2.body.items).toHaveLength(1);

    const weird = await request(app).get('/api/products?page=abc&sort=hack');
    expect(weird.status).toBe(200);
    expect(weird.body.page).toBe(1);
  });

  it('categorias públicas: só as que têm produtos ativos', async () => {
    const admin = await asAdmin();
    const aneis = await createCategory(admin, 'Anéis');
    await createCategory(admin, 'Vazia');
    await createProduct(admin, aneis.id);
    await createProduct(admin, aneis.id, { isActive: false });

    const res = await request(app).get('/api/categories');
    expect(res.body.categories).toEqual([
      expect.objectContaining({ name: 'Anéis', productCount: 1, imageUrl: null }),
    ]);
  });

  it('categorias públicas: capa é a foto da peça em destaque (ou a mais nova), em miniatura', async () => {
    const admin = await asAdmin();
    const aneis = await createCategory(admin, 'Anéis');
    const old = await createProduct(admin, aneis.id);
    const newest = await createProduct(admin, aneis.id);
    const hidden = await createProduct(admin, aneis.id, { isActive: false });
    const cloud = 'https://res.cloudinary.com/demo/image/upload/v1/produtos';
    await prisma.productImage.createMany({
      data: [
        { productId: old.id, url: `${cloud}/antiga.jpg`, position: 0 },
        { productId: newest.id, url: `${cloud}/nova-2.jpg`, position: 1 },
        { productId: newest.id, url: `${cloud}/nova-1.jpg`, position: 0 },
        { productId: hidden.id, url: `${cloud}/escondida.jpg`, position: 0 },
      ],
    });
    const cover = async () =>
      (await request(app).get('/api/categories')).body.categories[0].imageUrl;

    expect(await cover()).toBe(
      'https://res.cloudinary.com/demo/image/upload/c_fill,w_160,h_160,q_auto,f_auto/v1/produtos/nova-1.jpg',
    );
    // Marcada como destaque, a antiga vira a capa
    await prisma.product.update({ where: { id: old.id }, data: { isFeatured: true } });
    expect(await cover()).toMatch(/antiga\.jpg$/);
  });

  it('página do produto: sem estoque exato, sem variações inativas; inativo dá 404', async () => {
    const admin = await asAdmin();
    const category = await createCategory(admin);
    const product = await createProduct(admin, category.id, {
      variants: [
        { color: 'Dourado', stock: 2 },
        { color: 'Prateado', stock: 50 },
        { color: 'Rosé', stock: 9, isActive: false },
      ],
    });

    const res = await request(app).get(`/api/products/${product.slug}`);
    expect(res.status).toBe(200);
    expect(res.body.product.variants).toEqual([
      expect.objectContaining({ color: 'Dourado', inStock: true, lowStock: true }),
      expect.objectContaining({ color: 'Prateado', inStock: true, lowStock: false }),
    ]);
    expect(JSON.stringify(res.body)).not.toMatch(/"stock"|"sku"/);

    await prisma.product.update({ where: { id: product.id }, data: { isActive: false } });
    expect((await request(app).get(`/api/products/${product.slug}`)).status).toBe(404);
  });
});

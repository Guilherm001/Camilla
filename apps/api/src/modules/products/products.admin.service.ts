import {
  LOW_STOCK_THRESHOLD,
  MAX_IMAGES_PER_PRODUCT,
  type AdminProductRow,
  type Paginated,
  type ProductData,
  type adminProductListQuerySchema,
} from '@loja/shared';
import type { z } from 'zod';
import { Prisma } from '../../generated/prisma/client.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { processProductImage } from '../../lib/images.js';
import { prisma } from '../../lib/prisma.js';
import { slugify, uniqueSlug } from '../../lib/slug.js';
import { storage } from '../../lib/storage.js';
import {
  adminProductSelect,
  adminRowSelect,
  imageOrder,
  productOrderBy,
  toAdminProduct,
  toAdminProductRow,
} from './products.dto.js';
import { buildProductFilter, paginate } from './products.service.js';
import { assertCollectionsExist } from '../collections/collections.service.js';
import { topNewArrivalPosition } from '../home/home.service.js';

type AdminListQuery = z.output<typeof adminProductListQuerySchema>;
type VariantData = ProductData['variants'][number];

const PRODUCT_NOT_FOUND = 'Produto não encontrado';
const PRODUCT_SOLD =
  'Este produto já foi vendido (ou tem compras registradas) e não pode ser excluído. Desmarque “Produto ativo” para tirá-lo da vitrine.';

// ---------------------------------------------------------------------------
// Listagem e detalhe
// ---------------------------------------------------------------------------

export async function listAdminProducts(
  query: AdminListQuery,
): Promise<Paginated<AdminProductRow>> {
  const status: Prisma.ProductWhereInput[] =
    query.status === 'all' ? [] : [{ isActive: query.status === 'active' }];
  const stock: Prisma.ProductWhereInput[] =
    query.stock === 'all'
      ? []
      : [
          {
            variants: {
              some: {
                isActive: true,
                stock: query.stock === 'out' ? 0 : { lte: LOW_STOCK_THRESHOLD },
              },
            },
          },
        ];
  const where: Prisma.ProductWhereInput = {
    AND: [
      ...status,
      ...stock,
      // O admin também acha um produto pelo código (SKU) de uma variação
      ...buildProductFilter(query, [
        { variants: { some: { sku: { contains: query.search ?? '', mode: 'insensitive' } } } },
      ]),
    ],
  };

  const [total, rows] = await prisma.$transaction([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      select: adminRowSelect,
      orderBy: productOrderBy[query.sort],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);

  return paginate(rows.map(toAdminProductRow), total, query.page, query.pageSize);
}

export async function getAdminProduct(id: string) {
  const product = await prisma.product.findUnique({ where: { id }, select: adminProductSelect });
  if (!product) throw notFound(PRODUCT_NOT_FOUND);
  return toAdminProduct(product);
}

// ---------------------------------------------------------------------------
// Criar, editar e excluir
// ---------------------------------------------------------------------------

/** Campos do produto em si (sem variações), incluindo o preço de venda calculado. */
function productFields(data: ProductData) {
  return {
    name: data.name,
    description: data.description,
    priceCents: data.priceCents,
    promoPriceCents: data.promoPriceCents,
    salePriceCents: data.promoPriceCents ?? data.priceCents,
    isActive: data.isActive,
    isFeatured: data.isFeatured,
    // Tirou dos destaques: perde o lugar na fila (se voltar, entra no fim)
    ...(!data.isFeatured && { featuredPosition: null }),
    categoryId: data.categoryId,
    weightGrams: data.weightGrams,
  };
}

/** Liga o produto exatamente às coleções escolhidas (tira das que foram desmarcadas). */
const collectionLinks = (ids: string[]) => ({ set: ids.map((id) => ({ id })) });

async function assertCategoryExists(categoryId: string) {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category) {
    throw badRequest('Categoria não encontrada', { categoryId: ['Categoria não encontrada'] });
  }
}

/** "Dourado" -> "DOUR"; usado para montar SKUs legíveis. */
const abbreviate = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 4)
    .toUpperCase();

/**
 * Garante que toda variação tenha um SKU único no sistema inteiro.
 * - SKU informado pelo admin: não pode estar em uso por OUTRO produto.
 * - SKU vazio: geramos um a partir do produto e dos atributos, ex.: "ANE-SOL-DOUR-16".
 */
async function assignSkus(productSlug: string, variants: VariantData[], productId?: string) {
  const otherProducts = productId ? { productId: { not: productId } } : {};

  const provided = variants.map((v) => v.sku).filter((sku): sku is string => Boolean(sku));
  if (provided.length > 0) {
    const taken = await prisma.productVariant.findFirst({
      where: { sku: { in: provided }, ...otherProducts },
      select: { sku: true },
    });
    if (taken) {
      const message = `O código ${taken.sku} já é usado em outro produto`;
      throw conflict(message, { variants: [message] });
    }
  }

  const base = productSlug
    .split('-')
    .slice(0, 3)
    .map((word) => word.slice(0, 3).toUpperCase())
    .join('-');
  const existing = await prisma.productVariant.findMany({
    where: { sku: { startsWith: base }, ...otherProducts },
    select: { sku: true },
  });
  const used = new Set([...provided, ...existing.map((v) => v.sku)]);

  return variants.map((variant) => {
    if (variant.sku) return { ...variant, sku: variant.sku };
    const attributes = [variant.color, variant.model, variant.size]
      .filter((a): a is string => Boolean(a))
      .map(abbreviate);
    const candidate = [base, ...attributes].join('-');
    let sku = candidate;
    for (let n = 2; used.has(sku); n++) sku = `${candidate}-${n}`;
    used.add(sku);
    return { ...variant, sku };
  });
}

/**
 * Variações criadas juntas teriam o mesmo horário (o banco usa o início da transação)
 * e a ordem entre elas se perderia. Somar 1 ms por posição mantém a ordem digitada.
 */
const orderedDate = (index: number, base = Date.now()) => new Date(base + index);

function handleUniqueSku(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    const message = 'Algum código (SKU) já está em uso. Tente novamente.';
    throw conflict(message, { variants: [message] });
  }
  throw error;
}

export async function createProduct(data: ProductData) {
  await assertCategoryExists(data.categoryId);
  await assertCollectionsExist(data.collectionIds);

  const slug = await uniqueSlug(slugify(data.name), async (candidate) =>
    Boolean(await prisma.product.findUnique({ where: { slug: candidate }, select: { id: true } })),
  );
  const variants = await assignSkus(slug, data.variants);
  // Peça nova entra no topo da seção "Novidades" (a vendedora tira pelo painel se quiser)
  const newArrivalPosition = await topNewArrivalPosition();

  try {
    const product = await prisma.product.create({
      data: {
        ...productFields(data),
        slug,
        newArrivalPosition,
        collections: { connect: data.collectionIds.map((id) => ({ id })) },
        variants: {
          create: variants.map(({ id: _id, ...variant }, index) => ({
            ...variant,
            createdAt: orderedDate(index),
          })),
        },
      },
      select: adminProductSelect,
    });
    return toAdminProduct(product);
  } catch (error) {
    handleUniqueSku(error);
  }
}

/**
 * Edita o produto. A lista de variações enviada é a lista COMPLETA:
 * - com id: atualiza a variação existente;
 * - sem id: cria uma nova;
 * - as que existiam e não vieram: são apagadas.
 *   (Quando existirem pedidos, variações já vendidas serão desativadas em vez de apagadas.)
 * O slug NÃO muda ao renomear: a URL do produto pode já ter sido compartilhada.
 */
export async function updateProduct(id: string, data: ProductData) {
  const existing = await prisma.product.findUnique({
    where: { id },
    select: { slug: true, variants: { select: { id: true, sku: true } } },
  });
  if (!existing) throw notFound(PRODUCT_NOT_FOUND);
  await assertCategoryExists(data.categoryId);
  await assertCollectionsExist(data.collectionIds);

  const currentSkus = new Map(existing.variants.map((v) => [v.id, v.sku]));
  for (const variant of data.variants) {
    if (variant.id && !currentSkus.has(variant.id)) {
      throw badRequest('Variação não pertence a este produto', {
        variants: ['Variação não pertence a este produto'],
      });
    }
  }

  // Variação existente enviada sem SKU mantém o código que já tinha
  const withSkus = data.variants.map((v) =>
    v.id && !v.sku ? { ...v, sku: currentSkus.get(v.id) ?? null } : v,
  );
  const variants = await assignSkus(existing.slug, withSkus, id);
  const keepIds = variants.flatMap((v) => (v.id ? [v.id] : []));

  try {
    await prisma.$transaction(async (tx) => {
      await tx.productVariant.deleteMany({ where: { productId: id, id: { notIn: keepIds } } });
      let newIndex = 0;
      for (const { id: variantId, ...fields } of variants) {
        if (variantId) {
          await tx.productVariant.update({ where: { id: variantId }, data: fields });
        } else {
          await tx.productVariant.create({
            data: { ...fields, productId: id, createdAt: orderedDate(newIndex++) },
          });
        }
      }
      await tx.product.update({
        where: { id },
        data: { ...productFields(data), collections: collectionLinks(data.collectionIds) },
      });
    });
  } catch (error) {
    handleUniqueSku(error);
  }

  return getAdminProduct(id);
}

/**
 * Ajuste rápido de estoque (lista do painel): soma ou subtrai, em vez de gravar um
 * número. Se uma venda pelo site baixar o estoque no mesmo instante, nenhuma das
 * duas mudanças se perde. O estoque nunca fica negativo.
 */
export async function adjustStock(productId: string, variantId: string, delta: number) {
  const { count } = await prisma.productVariant.updateMany({
    where: { id: variantId, productId, ...(delta < 0 && { stock: { gte: -delta } }) },
    data: { stock: { increment: delta } },
  });
  const variant = await prisma.productVariant.findFirst({
    where: { id: variantId, productId },
    select: { id: true, stock: true },
  });
  if (!variant) throw notFound('Variação não encontrada');
  if (count === 0)
    throw conflict('O estoque não pode ficar negativo', {
      delta: ['O estoque não pode ficar negativo'],
    });
  return variant;
}

/**
 * Exclui o produto, as variações e as fotos (inclusive os arquivos).
 * Quando houver pedidos, produtos já vendidos deverão ser INATIVADOS em vez de excluídos.
 */
export async function deleteProduct(id: string) {
  const product = await prisma.product.findUnique({
    where: { id },
    select: {
      images: { select: { url: true } },
      _count: { select: { orderItems: true, manualSaleItems: true, purchaseItems: true } },
    },
  });
  if (!product) throw notFound(PRODUCT_NOT_FOUND);
  // Produto que já aparece em pedidos, vendas fora do site ou compras fica guardado:
  // o histórico (e os relatórios) precisam dele
  const { orderItems, manualSaleItems, purchaseItems } = product._count;
  if (orderItems + manualSaleItems + purchaseItems > 0) throw conflict(PRODUCT_SOLD);

  try {
    await prisma.product.delete({ where: { id } });
  } catch (error) {
    // Uma venda pode ter acontecido entre a checagem acima e a exclusão: o banco (Restrict) segura
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      throw conflict(PRODUCT_SOLD);
    }
    throw error;
  }
  await Promise.all(product.images.map((image) => storage.remove(image.url)));
}

// ---------------------------------------------------------------------------
// Fotos
// ---------------------------------------------------------------------------

type UploadedFile = { buffer: Buffer; originalname: string };

function listImages(productId: string) {
  return prisma.productImage.findMany({
    where: { productId },
    select: { id: true, url: true, alt: true },
    orderBy: imageOrder,
  });
}

export async function addImages(productId: string, files: UploadedFile[]) {
  if (files.length === 0) throw badRequest('Envie pelo menos uma foto');

  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { name: true, images: { select: { position: true } } },
  });
  if (!product) throw notFound(PRODUCT_NOT_FOUND);

  const current = product.images.length;
  if (current + files.length > MAX_IMAGES_PER_PRODUCT) {
    throw badRequest(
      `Cada produto pode ter no máximo ${MAX_IMAGES_PER_PRODUCT} fotos (este já tem ${current}).`,
    );
  }

  // 1. Confere e converte TODAS antes de salvar qualquer uma:
  //    se uma for inválida, nada é salvo.
  const processed: Buffer[] = [];
  for (const file of files)
    processed.push(await processProductImage(file.buffer, file.originalname));

  // 2. Salva os arquivos e registra no banco, depois das fotos que já existem
  const nextPosition = Math.max(-1, ...product.images.map((i) => i.position)) + 1;
  const urls: string[] = [];
  try {
    for (const buffer of processed) {
      urls.push(await storage.save(buffer, { folder: 'products', extension: 'webp' }));
    }
    await prisma.productImage.createMany({
      data: urls.map((url, i) => ({
        productId,
        url,
        alt: product.name,
        position: nextPosition + i,
      })),
    });
  } catch (error) {
    await Promise.all(urls.map((url) => storage.remove(url))); // não deixa arquivo órfão
    throw error;
  }

  return listImages(productId);
}

/** Recebe os ids das fotos na nova ordem (a primeira vira a capa). */
export async function reorderImages(productId: string, imageIds: string[]) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { images: { select: { id: true } } },
  });
  if (!product) throw notFound(PRODUCT_NOT_FOUND);

  const currentIds = new Set(product.images.map((i) => i.id));
  const sameImages =
    imageIds.length === currentIds.size &&
    new Set(imageIds).size === imageIds.length &&
    imageIds.every((imageId) => currentIds.has(imageId));
  if (!sameImages) throw badRequest('Envie todas as fotos do produto, cada uma uma vez');

  await prisma.$transaction(
    imageIds.map((imageId, position) =>
      prisma.productImage.update({ where: { id: imageId }, data: { position } }),
    ),
  );
  return listImages(productId);
}

export async function deleteImage(productId: string, imageId: string) {
  const image = await prisma.productImage.findFirst({ where: { id: imageId, productId } });
  if (!image) throw notFound('Foto não encontrada');

  await prisma.productImage.delete({ where: { id: imageId } });
  await storage.remove(image.url);
  return listImages(productId);
}

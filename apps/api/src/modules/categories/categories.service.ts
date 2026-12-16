import type { AdminCategory, CategoryInput, CategorySummary } from '@loja/shared';
import { Prisma } from '../../generated/prisma/client.js';
import { conflict, notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { slugify } from '../../lib/slug.js';

const NAME_IN_USE = 'Já existe uma categoria com este nome';

/**
 * Foto do Cloudinary em tamanho de miniatura (quadrada, 160px, formato e qualidade
 * automáticos): a bolinha da categoria não precisa baixar a foto inteira.
 * Fotos de outros lugares (pasta local em desenvolvimento) ficam como estão.
 */
export function thumbnailUrl(url: string) {
  return url.includes('res.cloudinary.com') && url.includes('/upload/')
    ? url.replace('/upload/', '/upload/c_fill,w_160,h_160,q_auto,f_auto/')
    : url;
}

/** Vitrine: só categorias que têm produtos ativos, com a contagem e uma foto de capa. */
export async function listPublicCategories(): Promise<CategorySummary[]> {
  const categories = await prisma.category.findMany({
    orderBy: [{ position: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      name: true,
      slug: true,
      _count: { select: { products: { where: { isActive: true } } } },
      // Capa: a peça em destaque (ou a mais nova) que tem foto
      products: {
        where: { isActive: true, images: { some: {} } },
        orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
        take: 1,
        select: { images: { orderBy: { position: 'asc' }, take: 1, select: { url: true } } },
      },
    },
  });
  return categories
    .map(({ _count, products, ...c }) => {
      const url = products[0]?.images[0]?.url;
      return { ...c, productCount: _count.products, imageUrl: url ? thumbnailUrl(url) : null };
    })
    .filter((c) => c.productCount > 0);
}

/** Admin: todas as categorias, com o total de produtos (ativos e inativos). */
export async function listAdminCategories(): Promise<AdminCategory[]> {
  const categories = await prisma.category.findMany({
    orderBy: [{ position: 'asc' }, { name: 'asc' }],
    select: { id: true, name: true, slug: true, _count: { select: { products: true } } },
  });
  return categories.map(({ _count, ...c }) => ({ ...c, productCount: _count.products }));
}

/**
 * Duas categorias não podem ter o mesmo nome, ignorando maiúsculas e acentos:
 * "Anéis", "anéis" e "Aneis" viram o mesmo slug ("aneis"), então comparamos pelo slug.
 * Devolve o slug que a categoria vai usar.
 */
async function availableSlug(name: string, ignoreId?: string) {
  const slug = slugify(name);
  const found = await prisma.category.findUnique({ where: { slug }, select: { id: true } });
  if (found && found.id !== ignoreId) throw conflict(NAME_IN_USE, { name: [NAME_IN_USE] });
  return slug;
}

// Se duas pessoas criarem a mesma categoria ao mesmo tempo, o índice único do banco segura.
function handleUniqueName(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw conflict(NAME_IN_USE, { name: [NAME_IN_USE] });
  }
  throw error;
}

export async function createCategory({ name }: CategoryInput) {
  try {
    // Categoria nova entra no fim da lista
    const last = await prisma.category.aggregate({ _max: { position: true } });
    const category = await prisma.category.create({
      data: { name, slug: await availableSlug(name), position: (last._max.position ?? 0) + 1 },
    });
    return { id: category.id, name: category.name, slug: category.slug, productCount: 0 };
  } catch (error) {
    handleUniqueName(error);
  }
}

/**
 * Renomear também atualiza o slug: o filtro da vitrine (?category=aneis)
 * acompanha o nome novo. (Produtos, ao contrário, mantêm o slug — ver products.)
 */
export async function updateCategory(id: string, { name }: CategoryInput) {
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) throw notFound('Categoria não encontrada');

  try {
    const category = await prisma.category.update({
      where: { id },
      data: { name, slug: await availableSlug(name, id) },
      select: { id: true, name: true, slug: true, _count: { select: { products: true } } },
    });
    const { _count, ...rest } = category;
    return { ...rest, productCount: _count.products };
  } catch (error) {
    handleUniqueName(error);
  }
}

/**
 * Nova ordem das categorias (a do painel). A lista precisa ter todas, sem faltar
 * nenhuma: assim duas abas abertas não bagunçam a ordem uma da outra.
 */
export async function reorderCategories(ids: string[]) {
  const all = await prisma.category.findMany({ select: { id: true } });
  if (all.length !== ids.length || !all.every((c) => ids.includes(c.id))) {
    throw conflict('A lista de categorias mudou. Atualize a página e tente de novo.');
  }
  await prisma.$transaction(
    ids.map((id, index) =>
      prisma.category.update({ where: { id }, data: { position: index + 1 } }),
    ),
  );
  return listAdminCategories();
}

/** Só apaga categoria vazia: produtos não podem ficar sem categoria. */
export async function deleteCategory(id: string) {
  const category = await prisma.category.findUnique({
    where: { id },
    select: { _count: { select: { products: true } } },
  });
  if (!category) throw notFound('Categoria não encontrada');

  const count = category._count.products;
  if (count > 0) {
    throw conflict(
      `Esta categoria tem ${count} produto${count > 1 ? 's' : ''}. Mova ou exclua os produtos antes.`,
    );
  }
  await prisma.category.delete({ where: { id } });
}

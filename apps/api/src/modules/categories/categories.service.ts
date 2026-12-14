import type { AdminCategory, CategoryInput, CategorySummary } from '@loja/shared';
import { Prisma } from '../../generated/prisma/client.js';
import { conflict, notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { slugify, uniqueSlug } from '../../lib/slug.js';

const NAME_IN_USE = 'Já existe uma categoria com este nome';

/** Vitrine: só categorias que têm produtos ativos, com a contagem deles. */
export async function listPublicCategories(): Promise<CategorySummary[]> {
  const categories = await prisma.category.findMany({
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      slug: true,
      _count: { select: { products: { where: { isActive: true } } } },
    },
  });
  return categories
    .map(({ _count, ...c }) => ({ ...c, productCount: _count.products }))
    .filter((c) => c.productCount > 0);
}

/** Admin: todas as categorias, com o total de produtos (ativos e inativos). */
export async function listAdminCategories(): Promise<AdminCategory[]> {
  const categories = await prisma.category.findMany({
    orderBy: { name: 'asc' },
    select: { id: true, name: true, slug: true, _count: { select: { products: true } } },
  });
  return categories.map(({ _count, ...c }) => ({ ...c, productCount: _count.products }));
}

function slugFor(name: string, ignoreId?: string) {
  return uniqueSlug(slugify(name), async (slug) => {
    const found = await prisma.category.findUnique({ where: { slug }, select: { id: true } });
    return found !== null && found.id !== ignoreId;
  });
}

function handleUniqueName(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw conflict(NAME_IN_USE, { name: [NAME_IN_USE] });
  }
  throw error;
}

export async function createCategory({ name }: CategoryInput) {
  try {
    const category = await prisma.category.create({
      data: { name, slug: await slugFor(name) },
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
      data: { name, slug: name === existing.name ? existing.slug : await slugFor(name, id) },
      select: { id: true, name: true, slug: true, _count: { select: { products: true } } },
    });
    const { _count, ...rest } = category;
    return { ...rest, productCount: _count.products };
  } catch (error) {
    handleUniqueName(error);
  }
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

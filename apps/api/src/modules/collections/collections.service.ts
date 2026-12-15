import type { AdminCollection, CollectionInput, CollectionSummary } from '@loja/shared';
import { Prisma } from '../../generated/prisma/client.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { slugify } from '../../lib/slug.js';

const NAME_IN_USE = 'Já existe uma coleção com este nome';
const NOT_FOUND = 'Coleção não encontrada';

/** Vitrine: só coleções ligadas que têm produtos ativos, com a contagem deles. */
export async function listPublicCollections(): Promise<CollectionSummary[]> {
  const collections = await prisma.collection.findMany({
    where: { isActive: true },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      slug: true,
      _count: { select: { products: { where: { isActive: true } } } },
    },
  });
  return collections
    .map(({ _count, ...c }) => ({ ...c, productCount: _count.products }))
    .filter((c) => c.productCount > 0);
}

const adminSelect = {
  id: true,
  name: true,
  slug: true,
  isActive: true,
  _count: { select: { products: true } },
} satisfies Prisma.CollectionSelect;

function toAdminCollection({
  _count,
  ...c
}: Prisma.CollectionGetPayload<{ select: typeof adminSelect }>): AdminCollection {
  return { ...c, productCount: _count.products };
}

/** Admin: todas as coleções (ligadas e desligadas), com o total de produtos. */
export async function listAdminCollections(): Promise<AdminCollection[]> {
  const collections = await prisma.collection.findMany({
    orderBy: { name: 'asc' },
    select: adminSelect,
  });
  return collections.map(toAdminCollection);
}

/** Mesmo cuidado das categorias: "Natal" e "natál" viram o mesmo slug, então não pode repetir. */
async function availableSlug(name: string, ignoreId?: string) {
  const slug = slugify(name);
  const found = await prisma.collection.findUnique({ where: { slug }, select: { id: true } });
  if (found && found.id !== ignoreId) throw conflict(NAME_IN_USE, { name: [NAME_IN_USE] });
  return slug;
}

function handleUniqueName(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw conflict(NAME_IN_USE, { name: [NAME_IN_USE] });
  }
  throw error;
}

export async function createCollection({ name, isActive }: CollectionInput) {
  try {
    const collection = await prisma.collection.create({
      data: { name, isActive, slug: await availableSlug(name) },
      select: adminSelect,
    });
    return toAdminCollection(collection);
  } catch (error) {
    handleUniqueName(error);
  }
}

/**
 * Renomear muda o slug (o link ?colecao= acompanha o nome novo).
 * Desligar só esconde a coleção da loja: os produtos continuam marcados nela.
 */
export async function updateCollection(id: string, { name, isActive }: CollectionInput) {
  const existing = await prisma.collection.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw notFound(NOT_FOUND);

  try {
    const collection = await prisma.collection.update({
      where: { id },
      data: { name, isActive, slug: await availableSlug(name, id) },
      select: adminSelect,
    });
    return toAdminCollection(collection);
  } catch (error) {
    handleUniqueName(error);
  }
}

/** Excluir a coleção só tira a etiqueta dos produtos; nenhum produto é apagado. */
export async function deleteCollection(id: string) {
  const existing = await prisma.collection.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw notFound(NOT_FOUND);
  await prisma.collection.delete({ where: { id } });
}

/** Usado ao salvar um produto: todas as coleções escolhidas precisam existir. */
export async function assertCollectionsExist(ids: string[]) {
  if (ids.length === 0) return;
  const count = await prisma.collection.count({ where: { id: { in: ids } } });
  if (count !== ids.length) {
    throw badRequest(NOT_FOUND, { collectionIds: ['Alguma coleção escolhida não existe mais'] });
  }
}

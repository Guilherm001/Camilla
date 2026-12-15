import type {
  CategorySummary,
  CollectionSummary,
  HomeContent,
  Paginated,
  ProductCard,
  ProductDetail,
  ProductListQuery,
} from '@loja/shared';
import { api, toQueryString } from './client';

// Rotas públicas da vitrine (não precisam de login).

export async function listCategories() {
  return (await api<{ categories: CategorySummary[] }>('/categories')).categories;
}

export async function listCollections() {
  return (await api<{ collections: CollectionSummary[] }>('/collections')).collections;
}

export function listProducts(query: ProductListQuery) {
  return api<Paginated<ProductCard>>(`/products${toQueryString(query)}`);
}

export async function getProduct(slug: string) {
  return (await api<{ product: ProductDetail }>(`/products/${encodeURIComponent(slug)}`)).product;
}

/** O que a página inicial mostra além da vitrine (fileira de destaques). */
export function getHome() {
  return api<HomeContent>('/home');
}

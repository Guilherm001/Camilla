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

/** "Combina com": peças de outras categorias que completam o produto. */
export async function getProductMatches(slug: string) {
  return (await api<{ products: ProductCard[] }>(`/products/${encodeURIComponent(slug)}/matches`))
    .products;
}

/** Favoritos: os produtos ainda à venda, na ordem em que foram salvos. */
export async function getFavorites(ids: string[]) {
  return (await api<{ products: ProductCard[] }>(`/favorites?ids=${ids.join(',')}`)).products;
}

/** O que a página inicial mostra além da vitrine (fileira de destaques). */
export function getHome() {
  return api<HomeContent>('/home');
}

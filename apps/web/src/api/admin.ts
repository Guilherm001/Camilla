import type {
  AdminCategory,
  AdminCustomer,
  AdminProduct,
  AdminProductListQuery,
  AdminProductRow,
  CategoryInput,
  CustomerListQuery,
  Paginated,
  ProductImage,
  ProductInput,
} from '@loja/shared';
import { api } from './client';

/** { search: 'anel', page: 2, category: undefined } -> "?search=anel&page=2" */
export function toQueryString(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

// ----- Categorias -----

export async function listCategories() {
  return (await api<{ categories: AdminCategory[] }>('/admin/categories')).categories;
}

export async function saveCategory({ id, ...input }: CategoryInput & { id?: string }) {
  const { category } = id
    ? await api<{ category: AdminCategory }>(`/admin/categories/${id}`, {
        method: 'PUT',
        body: input,
      })
    : await api<{ category: AdminCategory }>('/admin/categories', { method: 'POST', body: input });
  return category;
}

export function deleteCategory(id: string) {
  return api<void>(`/admin/categories/${id}`, { method: 'DELETE' });
}

// ----- Produtos -----

export function listProducts(query: AdminProductListQuery) {
  return api<Paginated<AdminProductRow>>(`/admin/products${toQueryString(query)}`);
}

export async function getProduct(id: string) {
  return (await api<{ product: AdminProduct }>(`/admin/products/${id}`)).product;
}

export async function saveProduct({ id, ...input }: ProductInput & { id?: string }) {
  const { product } = id
    ? await api<{ product: AdminProduct }>(`/admin/products/${id}`, { method: 'PUT', body: input })
    : await api<{ product: AdminProduct }>('/admin/products', { method: 'POST', body: input });
  return product;
}

export function deleteProduct(id: string) {
  return api<void>(`/admin/products/${id}`, { method: 'DELETE' });
}

// ----- Fotos (todas devolvem a lista de fotos já atualizada) -----

type ImagesResponse = { images: ProductImage[] };

export async function uploadImages(productId: string, files: File[]) {
  const form = new FormData();
  for (const file of files) form.append('images', file);
  await api<ImagesResponse>(`/admin/products/${productId}/images`, { method: 'POST', body: form });
}

export async function reorderImages(productId: string, imageIds: string[]) {
  const path = `/admin/products/${productId}/images/order`;
  return (await api<ImagesResponse>(path, { method: 'PUT', body: { imageIds } })).images;
}

export async function deleteImage(productId: string, imageId: string) {
  const path = `/admin/products/${productId}/images/${imageId}`;
  return (await api<ImagesResponse>(path, { method: 'DELETE' })).images;
}

// ----- Clientes (só leitura) -----

export function listCustomers(query: CustomerListQuery) {
  return api<Paginated<AdminCustomer>>(`/admin/customers${toQueryString(query)}`);
}

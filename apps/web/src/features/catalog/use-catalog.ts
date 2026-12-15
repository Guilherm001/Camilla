import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ProductListQuery } from '@loja/shared';
import * as catalogApi from '../../api/catalog';

// A vitrine muda pouco: guardamos o resultado por 1 minuto antes de buscar de novo.
const staleTime = 60_000;

export function useCategories() {
  return useQuery({
    queryKey: ['catalog', 'categories'],
    queryFn: catalogApi.listCategories,
    staleTime,
  });
}

export function useCollections() {
  return useQuery({
    queryKey: ['catalog', 'collections'],
    queryFn: catalogApi.listCollections,
    staleTime,
  });
}

export function useProducts(query: ProductListQuery) {
  return useQuery({
    queryKey: ['catalog', 'products', query],
    queryFn: () => catalogApi.listProducts(query),
    placeholderData: keepPreviousData,
    staleTime,
  });
}

export function useProduct(slug: string) {
  return useQuery({
    queryKey: ['catalog', 'product', slug],
    queryFn: () => catalogApi.getProduct(slug),
    staleTime,
  });
}

export function useProductMatches(slug: string) {
  return useQuery({
    queryKey: ['catalog', 'matches', slug],
    queryFn: () => catalogApi.getProductMatches(slug),
    staleTime,
  });
}

export function useHome() {
  return useQuery({ queryKey: ['catalog', 'home'], queryFn: catalogApi.getHome, staleTime });
}

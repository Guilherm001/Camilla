import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdminOrderListQuery,
  AdminProductListQuery,
  CustomerListQuery,
  HomeBanner,
  CustomerHistoryQuery,
  PeriodListQuery,
  SalesReportQuery,
  StoreCustomerListQuery,
} from '@loja/shared';
import * as adminApi from '../../api/admin';

// Todas as chaves do painel começam com 'admin'. Assim, uma alteração pode
// mandar recarregar "tudo de produtos" de uma vez: invalidateQueries(['admin', 'products']).
export const adminKeys = {
  categories: ['admin', 'categories'] as const,
  featured: ['admin', 'featured'] as const,
  newArrivals: ['admin', 'new-arrivals'] as const,
  collections: ['admin', 'collections'] as const,
  coupons: ['admin', 'coupons'] as const,
  notifications: ['admin', 'notifications'] as const,
  // Controle da loja: tudo embaixo de ['admin', 'control'] (uma venda nova muda
  // relatório, estoque e listas de uma vez)
  control: ['admin', 'control'] as const,
  storeCustomers: (query: StoreCustomerListQuery) =>
    ['admin', 'control', 'store-customers', query] as const,
  customerOptions: (search: string) => ['admin', 'control', 'customer-options', search] as const,
  manualSales: (query: PeriodListQuery) => ['admin', 'control', 'manual-sales', query] as const,
  purchases: (query: PeriodListQuery) => ['admin', 'control', 'purchases', query] as const,
  expenses: (query: PeriodListQuery) => ['admin', 'control', 'expenses', query] as const,
  salesReport: (query: SalesReportQuery) => ['admin', 'control', 'report', query] as const,
  receipt: (kind: string, ref: string) => ['admin', 'control', 'receipt', kind, ref] as const,
  customerHistory: (query: CustomerHistoryQuery) =>
    ['admin', 'control', 'customer-history', query] as const,
  products: ['admin', 'products'] as const,
  productList: (query: AdminProductListQuery) => ['admin', 'products', 'list', query] as const,
  product: (id: string) => ['admin', 'products', 'detail', id] as const,
  customers: (query: CustomerListQuery) => ['admin', 'customers', query] as const,
  orderList: (query: AdminOrderListQuery) => ['admin', 'orders', 'list', query] as const,
  order: (number: number) => ['admin', 'orders', 'detail', number] as const,
  settings: ['admin', 'settings'] as const,
  banner: ['admin', 'banner'] as const,
};

// ----- Categorias -----

export function useAdminCategories() {
  return useQuery({ queryKey: adminKeys.categories, queryFn: adminApi.listCategories });
}

export function useSaveCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminApi.saveCategory,
    // O nome da categoria aparece na lista de produtos: recarrega as duas
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin'] }),
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminApi.deleteCategory,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.categories }),
  });
}

export function useReorderCategories() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminApi.reorderCategories,
    onSuccess: (categories) => {
      queryClient.setQueryData(adminKeys.categories, categories);
      // A loja (bolinhas, menu, filtro) passa a mostrar na ordem nova
      return queryClient.invalidateQueries({ queryKey: ['catalog'] });
    },
  });
}

// ----- Novidades da página inicial -----

export function useNewArrivals() {
  return useQuery({ queryKey: adminKeys.newArrivals, queryFn: adminApi.listNewArrivals });
}

export function useSaveNewArrivals() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminApi.saveNewArrivals,
    onSuccess: (products) => {
      queryClient.setQueryData(adminKeys.newArrivals, products);
      return queryClient.invalidateQueries({ queryKey: ['catalog', 'home'] });
    },
  });
}

// ----- Destaques da página inicial -----

export function useFeatured() {
  return useQuery({ queryKey: adminKeys.featured, queryFn: adminApi.listFeatured });
}

export function useReorderFeatured() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminApi.reorderFeatured,
    onSuccess: (products) => {
      queryClient.setQueryData(adminKeys.featured, products);
      return queryClient.invalidateQueries({ queryKey: ['catalog', 'home'] });
    },
  });
}

// ----- Coleções -----

export function useAdminCollections() {
  return useQuery({ queryKey: adminKeys.collections, queryFn: adminApi.listCollections });
}

/** Criar, renomear, ligar/desligar ou excluir: muda o painel e a vitrine. */
function useCollectionMutation<T>(mutationFn: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog'] }),
      ]),
  });
}

export const useSaveCollection = () => useCollectionMutation(adminApi.saveCollection);
export const useDeleteCollection = () => useCollectionMutation(adminApi.deleteCollection);

// ----- Cupons -----

export function useAdminCoupons() {
  return useQuery({ queryKey: adminKeys.coupons, queryFn: adminApi.listCoupons });
}

export function useSaveCoupon() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminApi.saveCoupon,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.coupons }),
  });
}

export function useDeleteCoupon() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminApi.deleteCoupon,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.coupons }),
  });
}

// ----- Produtos -----

export function useAdminProducts(query: AdminProductListQuery) {
  return useQuery({
    queryKey: adminKeys.productList(query),
    queryFn: () => adminApi.listProducts(query),
    // Enquanto a próxima página carrega, a lista atual continua na tela (sem "piscar")
    placeholderData: keepPreviousData,
  });
}

export function useAdminProduct(id: string | undefined) {
  return useQuery({
    queryKey: adminKeys.product(id ?? ''),
    queryFn: () => adminApi.getProduct(id!),
    enabled: Boolean(id),
  });
}

/**
 * Produto mudou: recarrega listas e contagens (o detalhe já vem atualizado na resposta)
 * e a vitrine guardada (ex.: a fileira de destaques da página inicial).
 */
function useProductChanged() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin'] }),
      queryClient.invalidateQueries({ queryKey: ['catalog'] }),
    ]);
}

/**
 * Depois do ajuste rápido de estoque: recarrega o painel e a vitrine
 * (chamado ao fechar o ajuste, não a cada toque, para a lista não "pular").
 */
export function useRefreshAfterStock() {
  return useProductChanged();
}

export function useSaveProduct() {
  const queryClient = useQueryClient();
  const productChanged = useProductChanged();
  return useMutation({
    mutationFn: adminApi.saveProduct,
    onSuccess: async (product) => {
      await productChanged();
      queryClient.setQueryData(adminKeys.product(product.id), product);
    },
  });
}

export function useDeleteProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminApi.deleteProduct,
    // Só marca como desatualizado (refetchType 'none'): as listas recarregam quando
    // forem abertas. Recarregar agora buscaria o produto apagado e daria 404 na tela.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin'], refetchType: 'none' }),
  });
}

// ----- Fotos -----

export function useUploadImages(productId: string) {
  const productChanged = useProductChanged();
  return useMutation({
    mutationFn: (files: File[]) => adminApi.uploadImages(productId, files),
    onSuccess: productChanged,
  });
}

export function useReorderImages(productId: string) {
  const productChanged = useProductChanged();
  return useMutation({
    mutationFn: (imageIds: string[]) => adminApi.reorderImages(productId, imageIds),
    onSuccess: productChanged,
  });
}

export function useDeleteImage(productId: string) {
  const productChanged = useProductChanged();
  return useMutation({
    mutationFn: (imageId: string) => adminApi.deleteImage(productId, imageId),
    onSuccess: productChanged,
  });
}

// ----- Clientes -----

export function useAdminCustomers(query: CustomerListQuery) {
  return useQuery({
    queryKey: adminKeys.customers(query),
    queryFn: () => adminApi.listCustomers(query),
    placeholderData: keepPreviousData,
  });
}

// ----- Pedidos -----

export function useAdminOrders(query: AdminOrderListQuery) {
  return useQuery({
    queryKey: adminKeys.orderList(query),
    queryFn: () => adminApi.listOrders(query),
    placeholderData: keepPreviousData,
  });
}

export function useAdminOrder(number: number) {
  return useQuery({
    queryKey: adminKeys.order(number),
    queryFn: () => adminApi.getOrder(number),
    enabled: Number.isSafeInteger(number) && number > 0,
    retry: false, // 404 não melhora tentando de novo
  });
}

export function useUpdateOrderStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminApi.updateOrderStatus,
    onSuccess: (order) => {
      queryClient.setQueryData(adminKeys.order(order.number), order);
      // A situação aparece na lista e nos contadores do início do painel.
      // O cancelamento devolve estoque, então os produtos também recarregam.
      return queryClient.invalidateQueries({
        predicate: ({ queryKey }) =>
          queryKey[0] === 'admin' &&
          !(queryKey[1] === 'orders' && queryKey[2] === 'detail' && queryKey[3] === order.number),
      });
    },
    onError: (_error, { number }) =>
      // 409 = o pedido mudou por outro caminho (ex.: o pagamento chegou): busca de novo
      queryClient.invalidateQueries({ queryKey: adminKeys.order(number) }),
  });
}

export function useSetOrderShipping() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminApi.setOrderShipping,
    onSuccess: (order) => {
      queryClient.setQueryData(adminKeys.order(order.number), order);
      return queryClient.invalidateQueries({ queryKey: ['admin', 'orders', 'list'] });
    },
    onError: (_error, { number }) =>
      queryClient.invalidateQueries({ queryKey: adminKeys.order(number) }),
  });
}

// ----- Configurações -----

export function useAdminSettings() {
  return useQuery({ queryKey: adminKeys.settings, queryFn: adminApi.getSettings });
}

export function useSaveSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminApi.saveSettings,
    onSuccess: (settings) => queryClient.setQueryData(adminKeys.settings, settings),
  });
}

export function useNotificationStatus() {
  return useQuery({ queryKey: adminKeys.notifications, queryFn: adminApi.getNotifications });
}

export function useSendTestNotification() {
  return useMutation({ mutationFn: adminApi.sendTestNotification });
}

// ----- Banner da página inicial -----

export function useAdminBanner() {
  return useQuery({ queryKey: adminKeys.banner, queryFn: adminApi.getBanner });
}

/** Banner mudou: guarda a versão nova e manda a página inicial buscar de novo. */
function useBannerMutation<T>(mutationFn: (input: T) => Promise<HomeBanner>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (banner) => {
      queryClient.setQueryData(adminKeys.banner, banner);
      return queryClient.invalidateQueries({ queryKey: ['catalog', 'home'] });
    },
  });
}

export const useSaveBanner = () => useBannerMutation(adminApi.saveBanner);
export const useUploadBannerImage = () => useBannerMutation(adminApi.uploadBannerImage);
export const useRemoveBannerImage = () =>
  useBannerMutation((_: void) => adminApi.removeBannerImage());

// ----- Controle da loja -----

/** Depois de mudar vendas/compras: recarrega relatórios, listas e o estoque dos produtos. */
function useRefreshControl() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: adminKeys.control }),
      queryClient.invalidateQueries({ queryKey: adminKeys.products }),
    ]);
}

export function useStoreCustomers(query: StoreCustomerListQuery) {
  return useQuery({
    queryKey: adminKeys.storeCustomers(query),
    queryFn: () => adminApi.listStoreCustomers(query),
    placeholderData: keepPreviousData,
  });
}

export function useCustomerOptions(search: string) {
  return useQuery({
    queryKey: adminKeys.customerOptions(search),
    queryFn: () => adminApi.searchCustomerOptions(search),
    placeholderData: keepPreviousData,
  });
}

export function useSaveStoreCustomer() {
  const refresh = useRefreshControl();
  return useMutation({ mutationFn: adminApi.saveStoreCustomer, onSuccess: refresh });
}

export function useDeleteStoreCustomer() {
  const refresh = useRefreshControl();
  return useMutation({ mutationFn: adminApi.deleteStoreCustomer, onSuccess: refresh });
}

export function useManualSales(query: PeriodListQuery) {
  return useQuery({
    queryKey: adminKeys.manualSales(query),
    queryFn: () => adminApi.listManualSales(query),
    placeholderData: keepPreviousData,
  });
}

export function useCreateManualSale() {
  const refresh = useRefreshControl();
  return useMutation({ mutationFn: adminApi.createManualSale, onSuccess: refresh });
}

export function useDeleteManualSale() {
  const refresh = useRefreshControl();
  return useMutation({ mutationFn: adminApi.deleteManualSale, onSuccess: refresh });
}

export function usePurchases(query: PeriodListQuery) {
  return useQuery({
    queryKey: adminKeys.purchases(query),
    queryFn: () => adminApi.listPurchases(query),
    placeholderData: keepPreviousData,
  });
}

export function useCreatePurchase() {
  const refresh = useRefreshControl();
  return useMutation({ mutationFn: adminApi.createPurchase, onSuccess: refresh });
}

export function useDeletePurchase() {
  const refresh = useRefreshControl();
  return useMutation({ mutationFn: adminApi.deletePurchase, onSuccess: refresh });
}

export function useExpenses(query: PeriodListQuery) {
  return useQuery({
    queryKey: adminKeys.expenses(query),
    queryFn: () => adminApi.listExpenses(query),
    placeholderData: keepPreviousData,
  });
}

export function useSaveExpense() {
  const refresh = useRefreshControl();
  return useMutation({ mutationFn: adminApi.saveExpense, onSuccess: refresh });
}

export function useDeleteExpense() {
  const refresh = useRefreshControl();
  return useMutation({ mutationFn: adminApi.deleteExpense, onSuccess: refresh });
}

export function useSalesReport(query: SalesReportQuery) {
  return useQuery({
    queryKey: adminKeys.salesReport(query),
    queryFn: () => adminApi.getSalesReport(query),
    placeholderData: keepPreviousData,
  });
}

export function useReceipt(kind: adminApi.ReceiptKind, ref: string) {
  return useQuery({
    queryKey: adminKeys.receipt(kind, ref),
    queryFn: () => adminApi.getReceipt(kind, ref),
    retry: false,
  });
}

export function useCustomerHistory(query: CustomerHistoryQuery) {
  return useQuery({
    queryKey: adminKeys.customerHistory(query),
    queryFn: () => adminApi.getCustomerHistory(query),
  });
}

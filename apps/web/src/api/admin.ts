import type {
  FeaturedProduct,
  AdminCategory,
  AdminCollection,
  AdminCustomer,
  AdminOrderListQuery,
  AdminOrderSummary,
  AdminProduct,
  AdminProductListQuery,
  AdminProductRow,
  CategoryInput,
  CollectionInput,
  AdminCoupon,
  CouponInput,
  CustomerListQuery,
  OrderDetail,
  Paginated,
  ProductImage,
  ProductInput,
  SetOrderShippingInput,
  StoreSettings,
  StoreSettingsInput,
  UpdateOrderStatusInput,
  HomeBanner,
  HomeBannerInput,
  CustomerHistory,
  CustomerHistoryQuery,
  CustomerOption,
  ExpenseInput,
  ExpenseView,
  ManualSaleInput,
  ManualSaleView,
  PeriodListQuery,
  PeriodPage,
  PurchaseInput,
  PurchaseView,
  Receipt,
  SalesReport,
  SalesReportQuery,
  StoreCustomerInput,
  StoreCustomerListQuery,
  StoreCustomerRow,
} from '@loja/shared';
import { api, toQueryString } from './client';

// ----- Categorias -----

export async function listCategories() {
  return (await api<{ categories: AdminCategory[] }>('/admin/categories')).categories;
}

/** Nova ordem das categorias na loja (todas, da primeira à última) */
export async function reorderCategories(ids: string[]) {
  return (
    await api<{ categories: AdminCategory[] }>('/admin/categories/order', {
      method: 'PUT',
      body: { ids },
    })
  ).categories;
}

// ----- Novidades da página inicial -----

export async function listNewArrivals() {
  return (await api<{ products: FeaturedProduct[] }>('/admin/new-arrivals')).products;
}

export async function saveNewArrivals(ids: string[]) {
  return (
    await api<{ products: FeaturedProduct[] }>('/admin/new-arrivals', {
      method: 'PUT',
      body: { ids },
    })
  ).products;
}

// ----- Destaques da página inicial -----

export async function listFeatured() {
  return (await api<{ products: FeaturedProduct[] }>('/admin/highlights')).products;
}

export async function reorderFeatured(ids: string[]) {
  return (
    await api<{ products: FeaturedProduct[] }>('/admin/highlights/order', {
      method: 'PUT',
      body: { ids },
    })
  ).products;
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

// ----- Coleções -----

export async function listCollections() {
  return (await api<{ collections: AdminCollection[] }>('/admin/collections')).collections;
}

export async function saveCollection({ id, ...input }: CollectionInput & { id?: string }) {
  const { collection } = id
    ? await api<{ collection: AdminCollection }>(`/admin/collections/${id}`, {
        method: 'PUT',
        body: input,
      })
    : await api<{ collection: AdminCollection }>('/admin/collections', {
        method: 'POST',
        body: input,
      });
  return collection;
}

export function deleteCollection(id: string) {
  return api<void>(`/admin/collections/${id}`, { method: 'DELETE' });
}

// ----- Cupons -----

export async function listCoupons() {
  return (await api<{ coupons: AdminCoupon[] }>('/admin/coupons')).coupons;
}

export async function saveCoupon({ id, ...input }: CouponInput & { id?: string }) {
  const { coupon } = id
    ? await api<{ coupon: AdminCoupon }>(`/admin/coupons/${id}`, { method: 'PUT', body: input })
    : await api<{ coupon: AdminCoupon }>('/admin/coupons', { method: 'POST', body: input });
  return coupon;
}

export function deleteCoupon(id: string) {
  return api<void>(`/admin/coupons/${id}`, { method: 'DELETE' });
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

/** Ajuste rápido de estoque: soma (ou subtrai) ao estoque atual da variação. */
export async function adjustStock(productId: string, variantId: string, delta: number) {
  return (
    await api<{ variant: { id: string; stock: number } }>(
      `/admin/products/${productId}/variants/${variantId}/stock`,
      { method: 'PATCH', body: { delta } },
    )
  ).variant;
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

// ----- Pedidos -----

export function listOrders(query: AdminOrderListQuery) {
  const { shippingPending, ...rest } = query;
  const params = { ...rest, shippingPending: shippingPending ? 'true' : undefined };
  return api<Paginated<AdminOrderSummary>>(`/admin/orders${toQueryString(params)}`);
}

export async function getOrder(number: number) {
  return (await api<{ order: OrderDetail }>(`/admin/orders/${number}`)).order;
}

export async function updateOrderStatus({
  number,
  ...input
}: UpdateOrderStatusInput & { number: number }) {
  return (
    await api<{ order: OrderDetail }>(`/admin/orders/${number}/status`, {
      method: 'PATCH',
      body: input,
    })
  ).order;
}

/** Valor do frete por motoboy/Uber, informado depois do pedido. */
export async function setOrderShipping({
  number,
  ...input
}: SetOrderShippingInput & { number: number }) {
  return (
    await api<{ order: OrderDetail }>(`/admin/orders/${number}/shipping`, {
      method: 'PATCH',
      body: input,
    })
  ).order;
}

// ----- Configurações da loja -----

export async function getSettings() {
  return (await api<{ settings: StoreSettings }>('/admin/settings')).settings;
}

export async function saveSettings(input: StoreSettingsInput) {
  return (await api<{ settings: StoreSettings }>('/admin/settings', { method: 'PUT', body: input }))
    .settings;
}

// ----- Banner da página inicial -----

type BannerResponse = { banner: HomeBanner };

export async function getBanner() {
  return (await api<BannerResponse>('/admin/banner')).banner;
}

export async function saveBanner(input: HomeBannerInput) {
  return (await api<BannerResponse>('/admin/banner', { method: 'PUT', body: input })).banner;
}

export async function uploadBannerImage(file: File) {
  const form = new FormData();
  form.append('image', file);
  return (await api<BannerResponse>('/admin/banner/image', { method: 'POST', body: form })).banner;
}

export async function removeBannerImage() {
  return (await api<BannerResponse>('/admin/banner/image', { method: 'DELETE' })).banner;
}

// ----- Avisos para a vendedora (WhatsApp) -----

export async function getNotifications() {
  return api<{ whatsapp: boolean; simulated: boolean; email: boolean }>('/admin/notifications');
}

export type NotificationChannel = 'whatsapp' | 'email';

export async function sendTestNotification(channel: NotificationChannel) {
  return api<{ sent: boolean }>('/admin/notifications/test', {
    method: 'POST',
    body: { channel },
  });
}

// ----- Controle da loja: clientes da vendedora, vendas fora do site, compras, despesas -----

export function listStoreCustomers(query: StoreCustomerListQuery) {
  return api<Paginated<StoreCustomerRow>>(`/admin/store-customers${toQueryString(query)}`);
}

export async function searchCustomerOptions(search: string) {
  return (
    await api<{ options: CustomerOption[] }>(
      `/admin/store-customers/options${toQueryString({ search: search || undefined })}`,
    )
  ).options;
}

export async function saveStoreCustomer({ id, ...input }: StoreCustomerInput & { id?: string }) {
  const path = id ? `/admin/store-customers/${id}` : '/admin/store-customers';
  return (
    await api<{ customer: StoreCustomerRow }>(path, { method: id ? 'PUT' : 'POST', body: input })
  ).customer;
}

export function deleteStoreCustomer(id: string) {
  return api<void>(`/admin/store-customers/${id}`, { method: 'DELETE' });
}

export function listManualSales(query: PeriodListQuery) {
  return api<PeriodPage<ManualSaleView>>(`/admin/manual-sales${toQueryString(query)}`);
}

export async function createManualSale(input: ManualSaleInput) {
  return (
    await api<{ sale: ManualSaleView }>('/admin/manual-sales', { method: 'POST', body: input })
  ).sale;
}

export function deleteManualSale(id: string) {
  return api<void>(`/admin/manual-sales/${id}`, { method: 'DELETE' });
}

export function listPurchases(query: PeriodListQuery) {
  return api<PeriodPage<PurchaseView>>(`/admin/purchases${toQueryString(query)}`);
}

export async function createPurchase(input: PurchaseInput) {
  return (
    await api<{ purchase: PurchaseView }>('/admin/purchases', { method: 'POST', body: input })
  ).purchase;
}

export function deletePurchase(id: string) {
  return api<void>(`/admin/purchases/${id}`, { method: 'DELETE' });
}

export function listExpenses(query: PeriodListQuery) {
  return api<PeriodPage<ExpenseView>>(`/admin/expenses${toQueryString(query)}`);
}

export async function saveExpense({ id, ...input }: ExpenseInput & { id?: string }) {
  const path = id ? `/admin/expenses/${id}` : '/admin/expenses';
  return (await api<{ expense: ExpenseView }>(path, { method: id ? 'PUT' : 'POST', body: input }))
    .expense;
}

export function deleteExpense(id: string) {
  return api<void>(`/admin/expenses/${id}`, { method: 'DELETE' });
}

export async function getSalesReport(query: SalesReportQuery) {
  return (await api<{ report: SalesReport }>(`/admin/reports/sales${toQueryString(query)}`)).report;
}

// ----- Comprovantes -----

export type ReceiptKind = 'order' | 'sale';

/** Comprovante de um pedido do site (pelo número) ou de uma venda por fora (pelo id) */
export async function getReceipt(kind: ReceiptKind, ref: string) {
  return (await api<{ receipt: Receipt }>(`/admin/receipts/${kind}/${encodeURIComponent(ref)}`))
    .receipt;
}

export async function getCustomerHistory(query: CustomerHistoryQuery) {
  return (await api<{ history: CustomerHistory }>(`/admin/reports/customer${toQueryString(query)}`))
    .history;
}

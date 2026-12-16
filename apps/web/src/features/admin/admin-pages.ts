// Todas as telas do painel num arquivo só. O router importa este arquivo sob
// demanda (lazy): o código do painel só é baixado quando alguém abre uma página /admin.
// Isso é para deixar o site mais leve, não para segurança: quem protege os dados é a API.
export { AdminHomePage } from './AdminHomePage';
export { AdminLayout } from './AdminLayout';
export { CategoriesPage } from './categories/CategoriesPage';
export { CollectionsPage } from './collections/CollectionsPage';
export { CouponsPage } from './coupons/CouponsPage';
export { CustomersPage } from './customers/CustomersPage';
export { OrderPage } from './orders/OrderPage';
export { OrdersPage } from './orders/OrdersPage';
export { ProductFormPage } from './products/ProductFormPage';
export { ProductsPage } from './products/ProductsPage';
export { SettingsPage } from './settings/SettingsPage';
export { BannerPage } from './banner/BannerPage';
export { CashPage } from './control/CashPage';
export { CustomerHistoryPage } from './control/CustomerHistoryPage';
export { ReceiptPage } from './receipts/ReceiptPage';
export { ManualSaleFormPage } from './control/ManualSaleFormPage';
export { ManualSalesPage } from './control/ManualSalesPage';
export { PurchaseFormPage } from './control/PurchaseFormPage';
export { ReportsPage } from './control/ReportsPage';

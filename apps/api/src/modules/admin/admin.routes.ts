import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth.js';
import { adminCategoriesRouter } from '../categories/categories.routes.js';
import { adminCustomersRouter } from '../customers/customers.routes.js';
import { adminOrdersRouter } from '../orders/orders.routes.js';
import { adminProductsRouter } from '../products/products.routes.js';
import { adminSettingsRouter } from '../settings/settings.routes.js';
import { adminBannerRouter } from '../banner/banner.routes.js';
import { adminCollectionsRouter } from '../collections/collections.routes.js';
import { adminCouponsRouter } from '../coupons/coupons.routes.js';
import { adminNotificationsRouter } from '../notifications/notifications.routes.js';
import { adminReceiptsRouter } from '../receipts/receipts.routes.js';
import { adminHighlightsRouter, adminNewArrivalsRouter } from '../home/home.routes.js';
import {
  adminExpensesRouter,
  adminManualSalesRouter,
  adminPurchasesRouter,
  adminReportsRouter,
  adminStoreCustomersRouter,
} from '../sales/sales.routes.js';

/**
 * Tudo em /api/admin passa por aqui: primeiro exige login, depois perfil ADMIN.
 * Como a proteção está num lugar só, é impossível esquecer de proteger uma rota nova.
 */
export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.use('/categories', adminCategoriesRouter);
adminRouter.use('/collections', adminCollectionsRouter);
adminRouter.use('/coupons', adminCouponsRouter);
adminRouter.use('/notifications', adminNotificationsRouter);
adminRouter.use('/products', adminProductsRouter);
adminRouter.use('/customers', adminCustomersRouter);
adminRouter.use('/orders', adminOrdersRouter);
adminRouter.use('/settings', adminSettingsRouter);
adminRouter.use('/banner', adminBannerRouter);
adminRouter.use('/highlights', adminHighlightsRouter);
adminRouter.use('/new-arrivals', adminNewArrivalsRouter);
// Controle da loja: vendas fora do site, compras, despesas e relatórios
adminRouter.use('/store-customers', adminStoreCustomersRouter);
adminRouter.use('/manual-sales', adminManualSalesRouter);
adminRouter.use('/purchases', adminPurchasesRouter);
adminRouter.use('/expenses', adminExpensesRouter);
adminRouter.use('/reports', adminReportsRouter);
adminRouter.use('/receipts', adminReceiptsRouter);

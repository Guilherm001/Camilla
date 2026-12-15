import { Router } from 'express';
import { imageOrderSchema, productSchema, stockAdjustSchema } from '@loja/shared';
import { uploadProductImages } from '../../middlewares/upload.js';
import { validateBody } from '../../middlewares/validate.js';
import * as controller from './products.controller.js';

/** Vitrine: /api/products */
export const publicProductsRouter = Router();
publicProductsRouter.get('/', controller.list);
publicProductsRouter.get('/:slug', controller.getBySlug);
publicProductsRouter.get('/:slug/matches', controller.matches);

/** Admin: /api/admin/products (a proteção de admin é aplicada no adminRouter) */
export const adminProductsRouter = Router();
adminProductsRouter.get('/', controller.adminList);
adminProductsRouter.get('/:id', controller.adminGet);
adminProductsRouter.post('/', validateBody(productSchema), controller.create);
adminProductsRouter.put('/:id', validateBody(productSchema), controller.update);
adminProductsRouter.delete('/:id', controller.remove);
adminProductsRouter.patch(
  '/:id/variants/:variantId/stock',
  validateBody(stockAdjustSchema),
  controller.adjustStock,
);

adminProductsRouter.post('/:id/images', uploadProductImages, controller.addImages);
adminProductsRouter.put(
  '/:id/images/order',
  validateBody(imageOrderSchema),
  controller.reorderImages,
);
adminProductsRouter.delete('/:id/images/:imageId', controller.deleteImage);

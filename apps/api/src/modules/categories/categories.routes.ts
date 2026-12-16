import { Router } from 'express';
import { categorySchema, reorderSchema } from '@loja/shared';
import { validateBody } from '../../middlewares/validate.js';
import * as controller from './categories.controller.js';

/** Vitrine: GET /api/categories */
export const publicCategoriesRouter = Router();
publicCategoriesRouter.get('/', controller.listPublic);

/** Admin: /api/admin/categories (a proteção de admin é aplicada no adminRouter) */
export const adminCategoriesRouter = Router();
adminCategoriesRouter.get('/', controller.listAdmin);
adminCategoriesRouter.post('/', validateBody(categorySchema), controller.create);
// Antes de "/:id", senão "order" seria lido como um id
adminCategoriesRouter.put('/order', validateBody(reorderSchema), controller.reorder);
adminCategoriesRouter.put('/:id', validateBody(categorySchema), controller.update);
adminCategoriesRouter.delete('/:id', controller.remove);

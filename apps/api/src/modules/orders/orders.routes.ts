import { Router } from 'express';
import { checkoutSchema } from '@loja/shared';
import { requireAuth } from '../../middlewares/auth.js';
import { orderRateLimit } from '../../middlewares/rate-limit.js';
import { validateBody } from '../../middlewares/validate.js';
import * as controller from './orders.controller.js';

/**
 * /api/orders — os pedidos do cliente logado (o id vem sempre da sessão).
 * A lista de todos os pedidos, para o admin, fica em /api/admin/orders.
 */
export const ordersRouter = Router();

ordersRouter.use(requireAuth);

ordersRouter.post('/', orderRateLimit, validateBody(checkoutSchema), controller.create);
ordersRouter.get('/', controller.list);
ordersRouter.get('/:number', controller.get);

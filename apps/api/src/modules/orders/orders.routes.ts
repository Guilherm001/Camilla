import { Router } from 'express';
import { checkoutSchema } from '@loja/shared';
import { requireAuth } from '../../middlewares/auth.js';
import { orderRateLimit, paymentRateLimit } from '../../middlewares/rate-limit.js';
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
ordersRouter.post('/:number/payment', paymentRateLimit, controller.pay);
ordersRouter.post('/:number/cancel', controller.cancel);

/**
 * Admin: /api/admin/orders (a proteção de admin é aplicada no adminRouter).
 * Por enquanto só leitura: mudar a situação do pedido chega na etapa de pedidos.
 */
export const adminOrdersRouter = Router();
adminOrdersRouter.get('/', controller.adminList);
adminOrdersRouter.get('/:number', controller.adminGet);

import { Router } from 'express';
import { cartSchema } from '@loja/shared';
import { cartRateLimit } from '../../middlewares/rate-limit.js';
import { validateBody } from '../../middlewares/validate.js';
import * as controller from './cart.controller.js';

/**
 * /api/cart — público (dá para montar a sacola sem estar logado).
 * A sacola fica no navegador; esta rota só confere preços e estoque.
 * É POST porque recebe a lista de itens no corpo.
 */
export const cartRouter = Router();
cartRouter.post('/quote', cartRateLimit, validateBody(cartSchema), controller.quote);

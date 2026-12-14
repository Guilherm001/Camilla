import { Router, type Request, type Response } from 'express';
import { shippingQuoteSchema, type ShippingQuoteData } from '@loja/shared';
import { shippingRateLimit } from '../../middlewares/rate-limit.js';
import { validateBody } from '../../middlewares/validate.js';
import { quoteShipping } from './shipping.service.js';

/**
 * /api/shipping — público (dá para calcular o frete na sacola sem estar logado).
 * É POST porque recebe a lista de itens no corpo.
 */
export const shippingRouter = Router();

shippingRouter.post(
  '/quote',
  shippingRateLimit,
  validateBody(shippingQuoteSchema),
  async (req: Request, res: Response) => {
    res.json(await quoteShipping(req.body as ShippingQuoteData));
  },
);

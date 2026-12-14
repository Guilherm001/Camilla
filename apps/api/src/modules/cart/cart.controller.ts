import type { Request, Response } from 'express';
import type { CartInput } from '@loja/shared';
import * as service from './cart.service.js';

export async function quote(req: Request, res: Response) {
  const { items } = req.body as CartInput;
  res.json({ cart: await service.quoteCart(items) });
}

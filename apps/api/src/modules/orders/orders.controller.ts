import type { Request, Response } from 'express';
import { orderListQuerySchema, type CheckoutData } from '@loja/shared';
import { notFound } from '../../lib/errors.js';
import * as service from './orders.service.js';

export async function create(req: Request, res: Response) {
  const order = await service.createOrder(req.user!.id, req.body as CheckoutData);
  res.status(201).json({ order });
}

export async function list(req: Request, res: Response) {
  const query = orderListQuerySchema.parse(req.query);
  res.json(await service.listMyOrders(req.user!.id, query));
}

export async function get(req: Request<{ number: string }>, res: Response) {
  const number = Number(req.params.number);
  if (!Number.isSafeInteger(number) || number < 1) throw notFound('Pedido não encontrado');
  res.json({ order: await service.getMyOrder(req.user!.id, number) });
}

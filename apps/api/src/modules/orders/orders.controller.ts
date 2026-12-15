import type { Request, Response } from 'express';
import {
  adminOrderListQuerySchema,
  orderListQuerySchema,
  type CheckoutData,
  type UpdateOrderStatusData,
} from '@loja/shared';
import { notFound } from '../../lib/errors.js';
import * as paymentsService from '../payments/payments.service.js';
import * as cancelService from './orders.cancel.js';
import * as adminService from './orders.admin.service.js';
import * as service from './orders.service.js';

export async function create(req: Request, res: Response) {
  const order = await service.createOrder(req.user!.id, req.body as CheckoutData);
  res.status(201).json({ order });
}

export async function list(req: Request, res: Response) {
  const query = orderListQuerySchema.parse(req.query);
  res.json(await service.listMyOrders(req.user!.id, query));
}

/** "1001" -> 1001. Qualquer outra coisa ("abc", "-1") é tratada como pedido inexistente. */
function parseNumber(value: string) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1) throw notFound('Pedido não encontrado');
  return number;
}

export async function get(req: Request<{ number: string }>, res: Response) {
  const number = parseNumber(req.params.number);
  res.json({ order: await service.getMyOrder(req.user!.id, number) });
}

// ----- Admin (/api/admin/orders) -----

export async function adminList(req: Request, res: Response) {
  const query = adminOrderListQuerySchema.parse(req.query);
  res.json(await adminService.listOrders(query));
}

export async function adminGet(req: Request<{ number: string }>, res: Response) {
  res.json({ order: await adminService.getOrder(parseNumber(req.params.number)) });
}

/** PATCH /api/admin/orders/:number/status -> o admin muda a situação do pedido */
/** PATCH /api/admin/orders/:number/shipping -> o admin informa o valor do frete por motoboy */
export async function adminSetShipping(req: Request<{ number: string }>, res: Response) {
  const { shippingCents } = req.body as { shippingCents: number };
  res.json({
    order: await adminService.setOrderShipping(
      req.user!.id,
      parseNumber(req.params.number),
      shippingCents,
    ),
  });
}

export async function adminUpdateStatus(req: Request<{ number: string }>, res: Response) {
  const number = parseNumber(req.params.number);
  res.json({
    order: await adminService.updateOrderStatus(
      req.user!.id,
      number,
      req.body as UpdateOrderStatusData,
    ),
  });
}

/** POST /api/orders/:number/payment -> { url } do pagamento no Mercado Pago */
export async function pay(req: Request<{ number: string }>, res: Response) {
  res.json(await paymentsService.startPayment(req.user!.id, parseNumber(req.params.number)));
}

/** POST /api/orders/:number/cancel -> a cliente cancela um pedido ainda não pago */
export async function cancel(req: Request<{ number: string }>, res: Response) {
  res.json({
    order: await cancelService.cancelMyOrder(req.user!.id, parseNumber(req.params.number)),
  });
}

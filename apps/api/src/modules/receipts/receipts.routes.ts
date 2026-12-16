import { Router, type Request, type Response } from 'express';
import { notFound } from '../../lib/errors.js';
import { orderReceipt, saleReceipt } from './receipts.service.js';

/** /api/admin/receipts — dados do comprovante (login de admin exigido no adminRouter). */
export const adminReceiptsRouter = Router();

adminReceiptsRouter.get(
  '/order/:number',
  async (req: Request<{ number: string }>, res: Response) => {
    const number = Number(req.params.number);
    if (!Number.isSafeInteger(number) || number < 1) throw notFound('Pedido não encontrado');
    res.json({ receipt: await orderReceipt(number) });
  },
);

adminReceiptsRouter.get('/sale/:id', async (req: Request<{ id: string }>, res: Response) => {
  res.json({ receipt: await saleReceipt(req.params.id) });
});

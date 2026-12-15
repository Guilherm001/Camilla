import { Router, type Request, type Response } from 'express';
import {
  couponCheckSchema,
  couponSchema,
  type CouponCheckInput,
  type CouponData,
} from '@loja/shared';
import { requireAuth } from '../../middlewares/auth.js';
import { couponRateLimit } from '../../middlewares/rate-limit.js';
import { validateBody } from '../../middlewares/validate.js';
import * as service from './coupons.service.js';

/** Cliente: POST /api/coupons/check — confere o cupom para a sacola (precisa de login). */
export const couponsRouter = Router();
couponsRouter.post(
  '/check',
  requireAuth,
  couponRateLimit,
  validateBody(couponCheckSchema),
  async (req: Request, res: Response) => {
    res.json({ coupon: await service.checkCoupon(req.user!.id, req.body as CouponCheckInput) });
  },
);

/** Admin: /api/admin/coupons (a proteção de admin é aplicada no adminRouter) */
export const adminCouponsRouter = Router();

adminCouponsRouter.get('/', async (_req: Request, res: Response) => {
  res.json({ coupons: await service.listAdminCoupons() });
});

adminCouponsRouter.post('/', validateBody(couponSchema), async (req: Request, res: Response) => {
  res.status(201).json({ coupon: await service.createCoupon(req.body as CouponData) });
});

adminCouponsRouter.put(
  '/:id',
  validateBody(couponSchema),
  async (req: Request<{ id: string }>, res: Response) => {
    res.json({ coupon: await service.updateCoupon(req.params.id, req.body as CouponData) });
  },
);

adminCouponsRouter.delete('/:id', async (req: Request<{ id: string }>, res: Response) => {
  await service.deleteCoupon(req.params.id);
  res.status(204).end();
});

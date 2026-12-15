import { Router, type Request, type Response } from 'express';
import { homeBannerSchema, type HomeBannerData } from '@loja/shared';
import { uploadSingleImage } from '../../middlewares/upload.js';
import { validateBody } from '../../middlewares/validate.js';
import * as service from './banner.service.js';

/** /api/admin/banner — banner da página inicial (a proteção de admin fica no adminRouter). */
export const adminBannerRouter = Router();

adminBannerRouter.get('/', async (_req: Request, res: Response) => {
  res.json({ banner: await service.getBanner() });
});

adminBannerRouter.put('/', validateBody(homeBannerSchema), async (req: Request, res: Response) => {
  res.json({ banner: await service.updateBanner(req.body as HomeBannerData) });
});

adminBannerRouter.post('/image', uploadSingleImage, async (req: Request, res: Response) => {
  res.json({ banner: await service.setBannerImage(req.file) });
});

adminBannerRouter.delete('/image', async (_req: Request, res: Response) => {
  res.json({ banner: await service.removeBannerImage() });
});

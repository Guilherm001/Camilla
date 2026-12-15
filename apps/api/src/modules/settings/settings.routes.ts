import { Router, type Request, type Response } from 'express';
import { storeSettingsSchema, type StoreSettings } from '@loja/shared';
import { validateBody } from '../../middlewares/validate.js';
import { getStoreSettings, updateStoreSettings } from './settings.service.js';

/** /api/admin/settings — configurações da loja (a proteção de admin fica no adminRouter). */
export const adminSettingsRouter = Router();

adminSettingsRouter.get('/', async (_req: Request, res: Response) => {
  res.json({ settings: await getStoreSettings() });
});

adminSettingsRouter.put(
  '/',
  validateBody(storeSettingsSchema),
  async (req: Request, res: Response) => {
    res.json({ settings: await updateStoreSettings(req.body as StoreSettings) });
  },
);

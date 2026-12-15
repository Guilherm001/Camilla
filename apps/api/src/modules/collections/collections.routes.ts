import { Router, type Request, type Response } from 'express';
import { collectionSchema, type CollectionInput } from '@loja/shared';
import { validateBody } from '../../middlewares/validate.js';
import * as service from './collections.service.js';

/** Vitrine: GET /api/collections */
export const publicCollectionsRouter = Router();
publicCollectionsRouter.get('/', async (_req: Request, res: Response) => {
  res.json({ collections: await service.listPublicCollections() });
});

/** Admin: /api/admin/collections (a proteção de admin é aplicada no adminRouter) */
export const adminCollectionsRouter = Router();

adminCollectionsRouter.get('/', async (_req: Request, res: Response) => {
  res.json({ collections: await service.listAdminCollections() });
});

adminCollectionsRouter.post(
  '/',
  validateBody(collectionSchema),
  async (req: Request, res: Response) => {
    const collection = await service.createCollection(req.body as CollectionInput);
    res.status(201).json({ collection });
  },
);

adminCollectionsRouter.put(
  '/:id',
  validateBody(collectionSchema),
  async (req: Request<{ id: string }>, res: Response) => {
    const collection = await service.updateCollection(req.params.id, req.body as CollectionInput);
    res.json({ collection });
  },
);

adminCollectionsRouter.delete('/:id', async (req: Request<{ id: string }>, res: Response) => {
  await service.deleteCollection(req.params.id);
  res.status(204).end();
});

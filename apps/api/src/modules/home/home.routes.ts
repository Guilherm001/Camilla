import { Router } from 'express';
import { reorderSchema, type ReorderInput } from '@loja/shared';
import { validateBody } from '../../middlewares/validate.js';
import { getHomeContent, listFeatured, reorderFeatured } from './home.service.js';

/** /api/home — o que a página inicial mostra além da vitrine (pública). */
export const homeRouter = Router();

homeRouter.get('/', async (_req, res) => {
  res.json(await getHomeContent());
});

/** /api/admin/highlights — ordem da fileira de destaques. */
export const adminHighlightsRouter = Router();

adminHighlightsRouter.get('/', async (_req, res) => {
  res.json({ products: await listFeatured() });
});

adminHighlightsRouter.put('/order', validateBody(reorderSchema), async (req, res) => {
  const { ids } = req.body as ReorderInput;
  res.json({ products: await reorderFeatured(ids) });
});

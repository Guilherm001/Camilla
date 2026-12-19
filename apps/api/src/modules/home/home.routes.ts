import { Router } from 'express';
import {
  newArrivalsSchema,
  reorderSchema,
  type NewArrivalsInput,
  type ReorderInput,
} from '@loja/shared';
import { validateBody } from '../../middlewares/validate.js';
import {
  getHomeContent,
  listFeatured,
  listNewArrivals,
  reorderFeatured,
  setNewArrivals,
} from './home.service.js';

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

/** /api/admin/new-arrivals — a seção "Novidades": pôr, tirar e ordenar. */
export const adminNewArrivalsRouter = Router();

adminNewArrivalsRouter.get('/', async (_req, res) => {
  res.json({ products: await listNewArrivals() });
});

adminNewArrivalsRouter.put('/', validateBody(newArrivalsSchema), async (req, res) => {
  const { ids } = req.body as NewArrivalsInput;
  res.json({ products: await setNewArrivals(ids) });
});

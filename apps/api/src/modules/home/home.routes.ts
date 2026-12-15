import { Router } from 'express';
import { getHomeContent } from './home.service.js';

/** /api/home — o que a página inicial mostra além da vitrine (pública). */
export const homeRouter = Router();

homeRouter.get('/', async (_req, res) => {
  res.json(await getHomeContent());
});

import { Router, type Request, type Response } from 'express';
import { favoritesQuerySchema } from '@loja/shared';
import { listFavorites } from './products.service.js';

/**
 * GET /api/favorites?ids=a,b,c — público, sem login.
 * A lista de favoritos mora no navegador; aqui só buscamos os produtos
 * (preço e estoque atualizados). Produto desativado ou excluído não volta.
 */
export const favoritesRouter = Router();
favoritesRouter.get('/', async (req: Request, res: Response) => {
  const { ids } = favoritesQuerySchema.parse(req.query);
  res.json({ products: await listFavorites(ids) });
});

import type { Request, Response } from 'express';
import type { CategoryInput, ReorderInput } from '@loja/shared';
import * as service from './categories.service.js';

export async function listPublic(_req: Request, res: Response) {
  res.json({ categories: await service.listPublicCategories() });
}

export async function listAdmin(_req: Request, res: Response) {
  res.json({ categories: await service.listAdminCategories() });
}

export async function create(req: Request, res: Response) {
  const category = await service.createCategory(req.body as CategoryInput);
  res.status(201).json({ category });
}

export async function update(req: Request<{ id: string }>, res: Response) {
  const category = await service.updateCategory(req.params.id, req.body as CategoryInput);
  res.json({ category });
}

export async function reorder(req: Request, res: Response) {
  const { ids } = req.body as ReorderInput;
  res.json({ categories: await service.reorderCategories(ids) });
}

export async function remove(req: Request<{ id: string }>, res: Response) {
  await service.deleteCategory(req.params.id);
  res.status(204).end();
}

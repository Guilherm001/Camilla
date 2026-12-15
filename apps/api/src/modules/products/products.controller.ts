import type { Request, Response } from 'express';
import {
  adminProductListQuerySchema,
  productListQuerySchema,
  type ProductData,
} from '@loja/shared';
import * as admin from './products.admin.service.js';
import * as service from './products.service.js';

// ----- Vitrine -----

export async function list(req: Request, res: Response) {
  // A query string (?search=...&page=2) também é validada: valores estranhos
  // viram o padrão (ex.: page=abc -> 1) em vez de quebrar a página.
  const query = productListQuerySchema.parse(req.query);
  res.json(await service.listProducts(query));
}

export async function getBySlug(req: Request<{ slug: string }>, res: Response) {
  res.json({ product: await service.getProductBySlug(req.params.slug) });
}

export async function matches(req: Request<{ slug: string }>, res: Response) {
  res.json({ products: await service.getProductMatches(req.params.slug) });
}

// ----- Admin -----

export async function adjustStock(req: Request<{ id: string; variantId: string }>, res: Response) {
  const { delta } = req.body as { delta: number };
  res.json({ variant: await admin.adjustStock(req.params.id, req.params.variantId, delta) });
}

export async function adminList(req: Request, res: Response) {
  const query = adminProductListQuerySchema.parse(req.query);
  res.json(await admin.listAdminProducts(query));
}

export async function adminGet(req: Request<{ id: string }>, res: Response) {
  res.json({ product: await admin.getAdminProduct(req.params.id) });
}

export async function create(req: Request, res: Response) {
  const product = await admin.createProduct(req.body as ProductData);
  res.status(201).json({ product });
}

export async function update(req: Request<{ id: string }>, res: Response) {
  const product = await admin.updateProduct(req.params.id, req.body as ProductData);
  res.json({ product });
}

export async function remove(req: Request<{ id: string }>, res: Response) {
  await admin.deleteProduct(req.params.id);
  res.status(204).end();
}

export async function addImages(req: Request<{ id: string }>, res: Response) {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  const images = await admin.addImages(req.params.id, files);
  res.status(201).json({ images });
}

export async function reorderImages(req: Request<{ id: string }>, res: Response) {
  const { imageIds } = req.body as { imageIds: string[] };
  res.json({ images: await admin.reorderImages(req.params.id, imageIds) });
}

export async function deleteImage(req: Request<{ id: string; imageId: string }>, res: Response) {
  res.json({ images: await admin.deleteImage(req.params.id, req.params.imageId) });
}

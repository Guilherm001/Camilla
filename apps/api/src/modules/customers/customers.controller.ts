import type { Request, Response } from 'express';
import { customerListQuerySchema } from '@loja/shared';
import * as service from './customers.service.js';

export async function list(req: Request, res: Response) {
  const query = customerListQuerySchema.parse(req.query);
  res.json(await service.listCustomers(query));
}

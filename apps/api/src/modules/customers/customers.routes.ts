import { Router } from 'express';
import * as controller from './customers.controller.js';

/**
 * Admin: /api/admin/customers (a proteção de admin é aplicada no adminRouter).
 * Só leitura: o admin não cria, edita nem apaga clientes. Cada cliente cuida
 * dos próprios dados em "Minha conta".
 */
export const adminCustomersRouter = Router();
adminCustomersRouter.get('/', controller.list);

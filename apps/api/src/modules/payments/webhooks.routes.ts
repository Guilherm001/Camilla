import { Router } from 'express';
import { webhookRateLimit } from '../../middlewares/rate-limit.js';
import * as controller from './webhooks.controller.js';

/**
 * /api/webhooks — avisos que OUTROS SERVIDORES mandam para nós (não o navegador).
 * Não usam login: a segurança é a assinatura conferida em cada aviso.
 */
export const webhooksRouter = Router();
webhooksRouter.post('/mercadopago', webhookRateLimit, controller.mercadoPago);

import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';

/** Endereço gratuito que o Render dá ao serviço (ex.: mylla-acessorios.onrender.com). */
const RENDER_HOST = /\.onrender\.com$/i;

/**
 * Com domínio próprio, o site continua abrindo também no endereço antigo do Render.
 * Só que login e compras são aceitos apenas do endereço oficial (WEB_ORIGIN), então
 * quem chega pelo antigo é mandado para o novo, na mesma página.
 *
 * A API (/api) fica de fora: o Render confere a saúde em /api/health e o Mercado Pago
 * pode avisar pagamentos no endereço antigo.
 */
export function redirectToCanonicalHost(req: Request, res: Response, next: NextFunction) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  if (req.path === '/api' || req.path.startsWith('/api/')) return next();

  const official = new URL(env.WEB_ORIGIN);
  if (!RENDER_HOST.test(req.hostname) || req.hostname === official.hostname) return next();

  res.redirect(301, new URL(req.originalUrl, official.origin).href);
}

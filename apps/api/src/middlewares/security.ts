import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { forbidden } from '../lib/errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Defesa extra contra CSRF (um site malicioso fazendo o navegador da pessoa logada
 * enviar um pedido para a nossa API). O cookie SameSite=Lax já bloqueia o principal;
 * aqui também recusamos alterações (POST, PUT, PATCH, DELETE) vindas de outra origem.
 *
 * Navegadores sempre mandam o cabeçalho Origin nesses pedidos. Quando ele não vem
 * (ex.: curl, testes automatizados), não é um navegador agindo pela pessoa.
 */
export function sameOriginOnly(req: Request, _res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method)) return next();
  const origin = req.get('origin');
  if (origin && origin !== env.WEB_ORIGIN) throw forbidden('Origem não permitida');
  next();
}

/**
 * Respostas com dados pessoais não devem ficar guardadas em cache
 * (no navegador de um computador compartilhado, ou num proxy no caminho).
 */
export function noStore(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('Cache-Control', 'no-store');
  next();
}

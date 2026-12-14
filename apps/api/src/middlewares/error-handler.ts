import type { NextFunction, Request, Response } from 'express';
import { ZodError, z } from 'zod';
import type { ApiError } from '@loja/shared';
import { AppError } from '../lib/errors.js';

function send(res: Response, status: number, error: ApiError['error']) {
  res.status(status).json({ error } satisfies ApiError);
}

/** Rota /api/* que não existe. */
export function notFoundHandler(_req: Request, res: Response) {
  send(res, 404, { message: 'Rota não encontrada' });
}

/**
 * Último middleware: todo erro lançado nas rotas cai aqui.
 * No Express 5, erros em funções async também chegam aqui automaticamente.
 */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    const { fieldErrors } = z.flattenError(err);
    return send(res, 400, {
      message: 'Dados inválidos',
      fields: fieldErrors as Record<string, string[]>,
    });
  }

  if (err instanceof AppError) {
    return send(res, err.status, { message: err.message, fields: err.fields });
  }

  // JSON mal formado ou corpo grande demais (erros do express.json)
  if (typeof err === 'object' && err !== null && 'type' in err) {
    if (err.type === 'entity.parse.failed') return send(res, 400, { message: 'JSON inválido' });
    if (err.type === 'entity.too.large')
      return send(res, 413, { message: 'Requisição grande demais' });
  }

  // Erro inesperado: registra no log, mas não revela detalhes para quem chamou.
  console.error(err);
  send(res, 500, { message: 'Erro interno. Tente novamente mais tarde.' });
}

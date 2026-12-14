import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ZodError, z } from 'zod';
import { MAX_IMAGE_SIZE_MB, type ApiError } from '@loja/shared';
import { AppError } from '../lib/errors.js';
import { MAX_FILES_PER_UPLOAD } from './upload.js';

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

  // Problemas no envio de arquivos (multer)
  if (err instanceof multer.MulterError) {
    const messages: Partial<Record<multer.ErrorCode, string>> = {
      LIMIT_FILE_SIZE: `Cada foto pode ter no máximo ${MAX_IMAGE_SIZE_MB} MB`,
      LIMIT_FILE_COUNT: `Envie no máximo ${MAX_FILES_PER_UPLOAD} fotos por vez`,
      LIMIT_UNEXPECTED_FILE: 'Envie as fotos no campo "images"',
    };
    return send(res, 400, {
      message: messages[err.code] ?? 'Não foi possível receber os arquivos',
    });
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

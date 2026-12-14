import type { NextFunction, Request, Response } from 'express';
import type { z } from 'zod';

/**
 * Valida (e limpa) o corpo da requisição com um schema Zod.
 * - Campos que não estão no schema são DESCARTADOS. Ex.: se alguém mandar
 *   { "role": "ADMIN" } no cadastro, esse campo simplesmente some.
 * - Se algo estiver inválido, o ZodError vai para o error handler (resposta 400).
 */
export function validateBody(schema: z.ZodType) {
  return (req: Request, _res: Response, next: NextFunction) => {
    req.body = schema.parse(req.body ?? {});
    next();
  };
}

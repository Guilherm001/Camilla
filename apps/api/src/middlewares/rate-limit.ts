import { rateLimit } from 'express-rate-limit';
import type { ApiError } from '@loja/shared';
import { env } from '../config/env.js';

// Limites de tentativas por IP, para tornar inviável "chutar" senhas (força bruta)
// ou criar contas em massa. Nos testes automatizados ficam desligados,
// senão os próprios testes seriam bloqueados.

const FIFTEEN_MINUTES = 15 * 60 * 1000;

const common = {
  windowMs: FIFTEEN_MINUTES,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: {
    error: { message: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' },
  } satisfies ApiError,
} as const;

/** Login: no máximo 10 tentativas ERRADAS a cada 15 minutos (as que dão certo não contam). */
export const loginRateLimit = rateLimit({ ...common, limit: 10, skipSuccessfulRequests: true });

/** Cadastro: no máximo 10 cadastros a cada 15 minutos. */
export const registerRateLimit = rateLimit({ ...common, limit: 10 });

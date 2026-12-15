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

/**
 * Pedidos: no máximo 10 a cada 15 minutos por CLIENTE (não por IP). Como cada pedido
 * segura o estoque, isso impede que alguém "trave" os produtos criando pedidos em massa.
 */
export const orderRateLimit = rateLimit({
  ...common,
  limit: 10,
  keyGenerator: (req) => req.user!.id, // a rota exige login, então sempre há usuário
});

/**
 * Sacola: rota pública que consulta o banco. O limite é folgado (cada mudança na
 * sacola faz uma consulta), mas impede que um robô a chame sem parar.
 */
export const cartRateLimit = rateLimit({ ...common, limit: 300 });

/** Pagamento: no máximo 20 links pedidos a cada 15 minutos por cliente. */
export const paymentRateLimit = rateLimit({
  ...common,
  limit: 20,
  keyGenerator: (req) => req.user!.id,
});

/** Avisos do Mercado Pago: limite folgado, só para conter abuso de quem chama a rota à toa. */
/** Cotação de frete: cada uma consulta o Melhor Envio, então o limite é menor que o da sacola. */
export const shippingRateLimit = rateLimit({ ...common, limit: 60 });

export const webhookRateLimit = rateLimit({ ...common, limit: 600 });

/** "Esqueci minha senha": cada pedido pode mandar um e-mail, então o limite é baixo. */
export const forgotPasswordRateLimit = rateLimit({ ...common, limit: 5 });

/** Troca de senha pelo link: limite contra quem tenta "chutar" códigos. */
export const resetPasswordRateLimit = rateLimit({ ...common, limit: 10 });

/**
 * Cupom: no máximo 15 códigos ERRADOS a cada 15 minutos por cliente, para ninguém
 * ficar "chutando" códigos até acertar um (os que dão certo não contam).
 */
export const couponRateLimit = rateLimit({
  ...common,
  limit: 15,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => req.user!.id,
});

import type { Request, Response } from 'express';
import { env } from '../../config/env.js';
import { AppError, badRequest, unauthorized } from '../../lib/errors.js';
import { syncPayment } from './payments.service.js';
import { isValidSignature } from './webhook-signature.js';

type Notification = { type?: string; action?: string; data?: { id?: string | number } };

const first = (value: unknown) => (typeof value === 'string' ? value : undefined);

/**
 * POST /api/webhooks/mercadopago — aviso do Mercado Pago de que um pagamento mudou.
 * 1. Confere a assinatura (senão, 401: não veio do Mercado Pago).
 * 2. Consulta o pagamento NA API do Mercado Pago (não confia no conteúdo do aviso).
 * 3. Responde 200. Se der erro no meio, responde erro e o Mercado Pago tenta de novo.
 */
export async function mercadoPago(req: Request, res: Response) {
  const secret = env.MERCADO_PAGO_WEBHOOK_SECRET;
  if (!secret) {
    console.warn('[webhook] aviso recusado: MERCADO_PAGO_WEBHOOK_SECRET não configurado');
    throw new AppError(503, 'Avisos de pagamento não configurados');
  }

  const body = (req.body ?? {}) as Notification;
  const queryDataId = first(req.query['data.id']);

  const valid = isValidSignature({
    signatureHeader: req.get('x-signature'),
    requestId: req.get('x-request-id'),
    dataId: queryDataId,
    secret,
  });
  if (!valid) throw unauthorized('Assinatura inválida');

  // Só nos interessam avisos de pagamento (outros tipos são confirmados e ignorados)
  const type = body.type ?? first(req.query.type) ?? first(req.query.topic);
  if (type !== 'payment') {
    res.status(200).json({ received: true });
    return;
  }

  const paymentId = queryDataId ?? (body.data?.id !== undefined ? String(body.data.id) : '');
  if (!/^\d{1,30}$/.test(paymentId)) throw badRequest('Pagamento inválido');

  await syncPayment(paymentId);
  res.status(200).json({ received: true });
}

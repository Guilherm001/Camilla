import { env } from '../../config/env.js';
import { conflict, notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { createPreference } from './mercado-pago.js';

export const NOT_AWAITING_PAYMENT = 'Este pedido não está aguardando pagamento.';
export const PAYMENT_EXPIRED = 'O prazo para pagar este pedido terminou. Faça um novo pedido.';

/**
 * O Mercado Pago não aceita endereços locais (localhost) para a volta da cliente.
 * Em desenvolvimento, o link vai sem endereço de volta; com o site no ar, vai com.
 */
export function isPublicOrigin(origin: string) {
  const { hostname } = new URL(origin);
  return !['localhost', '127.0.0.1', '[::1]'].includes(hostname);
}

/**
 * Gera (ou reaproveita) o link de pagamento do pedido no Mercado Pago.
 * Só a dona do pedido, só enquanto ele aguarda pagamento e dentro do prazo.
 */
export async function startPayment(userId: string, number: number): Promise<{ url: string }> {
  const order = await prisma.order.findFirst({
    where: { number, userId },
    include: { items: { orderBy: { id: 'asc' } } },
  });
  if (!order) throw notFound('Pedido não encontrado');
  if (order.status !== 'AWAITING_PAYMENT') throw conflict(NOT_AWAITING_PAYMENT);
  if (order.expiresAt && order.expiresAt <= new Date()) throw conflict(PAYMENT_EXPIRED);

  // Já existe um link válido: usa o mesmo (não cria outro a cada clique)
  if (order.paymentUrl) return { url: order.paymentUrl };

  const site = isPublicOrigin(env.WEB_ORIGIN) ? env.WEB_ORIGIN : undefined;
  const expiresAt =
    order.expiresAt ?? new Date(Date.now() + env.ORDER_PAYMENT_WINDOW_HOURS * 60 * 60 * 1000);

  const preference = await createPreference({
    externalReference: order.id,
    items: order.items.map((item) => ({
      id: item.sku,
      title: item.variantLabel ? `${item.productName} (${item.variantLabel})` : item.productName,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      // Foto só com o site no ar (o Mercado Pago precisa conseguir baixá-la)
      ...(site && item.imageUrl && { pictureUrl: `${site}${item.imageUrl}` }),
    })),
    shippingCents: order.shippingCents,
    payer: { name: order.customerName, email: order.customerEmail, cpf: order.customerCpf },
    expiresAt,
    returnUrl: site && `${site}/minha-conta/pedidos/${order.number}?pagamento=retorno`,
    metadata: { order_number: order.number },
  });

  await prisma.order.update({
    where: { id: order.id },
    data: { paymentPreferenceId: preference.id, paymentUrl: preference.url },
  });
  return { url: preference.url };
}

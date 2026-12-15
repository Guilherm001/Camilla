import { env } from '../../config/env.js';
import { conflict, notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import type { PaymentStatus } from '../../generated/prisma/client.js';
import { createPreference, getPayment, type MercadoPagoPayment } from './mercado-pago.js';
import { notifySeller } from '../../lib/seller-notifier.js';
import { paymentApprovedMessage, paymentReviewMessage } from '../notifications/seller-messages.js';

export const NOT_AWAITING_PAYMENT = 'Este pedido não está aguardando pagamento.';
export const PAYMENT_EXPIRED = 'O prazo para pagar este pedido terminou. Faça um novo pedido.';
export const SHIPPING_PENDING =
  'A loja ainda vai informar o valor da entrega por motoboy. Depois disso, você poderá pagar.';

/**
 * O Mercado Pago não aceita endereços locais (localhost) para a volta da cliente.
 * Em desenvolvimento, o link vai sem endereço de volta; com o site no ar, vai com.
 */
export function isPublicOrigin(origin: string) {
  const { hostname } = new URL(origin);
  return !['localhost', '127.0.0.1', '[::1]'].includes(hostname);
}

type OrderForPayment = {
  number: number;
  subtotalCents: number;
  discountCents: number;
  couponCode: string | null;
  items: {
    sku: string;
    productName: string;
    variantLabel: string | null;
    quantity: number;
    unitPriceCents: number;
    imageUrl: string | null;
  }[];
};

/**
 * Itens enviados ao Mercado Pago. Com cupom, vai uma linha só com o valor das peças
 * já com desconto (o Mercado Pago não aceita item com valor negativo); assim o
 * total cobrado é exatamente o total do pedido.
 */
export function paymentItems(order: OrderForPayment, site?: string) {
  if (order.discountCents > 0) {
    const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
    return [
      {
        id: `pedido-${order.number}`,
        title: `Pedido #${order.number} (${units} ${units === 1 ? 'peça' : 'peças'}, cupom ${order.couponCode})`,
        quantity: 1,
        unitPriceCents: order.subtotalCents - order.discountCents,
      },
    ];
  }
  return order.items.map((item) => ({
    id: item.sku,
    title: item.variantLabel ? `${item.productName} (${item.variantLabel})` : item.productName,
    quantity: item.quantity,
    unitPriceCents: item.unitPriceCents,
    // Foto só com o site no ar (o Mercado Pago precisa conseguir baixá-la)
    ...(site && item.imageUrl && { pictureUrl: `${site}${item.imageUrl}` }),
  }));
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
  if (order.shippingPending) throw conflict(SHIPPING_PENDING);
  if (order.expiresAt && order.expiresAt <= new Date()) throw conflict(PAYMENT_EXPIRED);

  // Já existe um link válido: usa o mesmo (não cria outro a cada clique)
  if (order.paymentUrl) return { url: order.paymentUrl };

  const site = isPublicOrigin(env.WEB_ORIGIN) ? env.WEB_ORIGIN : undefined;
  const expiresAt =
    order.expiresAt ?? new Date(Date.now() + env.ORDER_PAYMENT_WINDOW_HOURS * 60 * 60 * 1000);

  const preference = await createPreference({
    externalReference: order.id,
    items: paymentItems(order, site),
    shippingCents: order.shippingCents,
    payer: { name: order.customerName, email: order.customerEmail, cpf: order.customerCpf },
    expiresAt,
    returnUrl: site && `${site}/minha-conta/pedidos/${order.number}?pagamento=retorno`,
    notificationUrl: webhookUrl(),
    metadata: { order_number: order.number },
  });

  await prisma.order.update({
    where: { id: order.id },
    data: { paymentPreferenceId: preference.id, paymentUrl: preference.url },
  });
  return { url: preference.url };
}

/** Onde o Mercado Pago deve mandar os avisos (só com a API num endereço público). */
function webhookUrl() {
  const api = env.API_PUBLIC_URL;
  if (!api || !isPublicOrigin(api)) return undefined;
  return `${api.replace(/\/$/, '')}/api/webhooks/mercadopago`;
}

/** Situação do Mercado Pago -> a nossa. */
export function toPaymentStatus(status: string): PaymentStatus {
  switch (status) {
    case 'approved':
      return 'APPROVED';
    case 'rejected':
      return 'REJECTED';
    case 'cancelled':
      return 'CANCELED';
    case 'refunded':
      return 'REFUNDED';
    case 'charged_back':
      return 'CHARGED_BACK';
    default:
      // pending, authorized, in_process, in_mediation e qualquer novidade: ainda em aberto
      return 'PENDING';
  }
}

/** "24.5" ou 24.5 (reais) -> 2450 (centavos), sem erro de arredondamento. */
const toCents = (value: number | string) => Math.round(Number(value) * 100);

export type SyncResult =
  | 'ignored' // não é de um pedido nosso
  | 'recorded' // tentativa registrada, pedido sem mudança
  | 'paid' // pedido passou para "Pago" agora
  | 'needs-review'; // pago, mas algo não bate: o admin precisa olhar

/**
 * Atualiza um pagamento a partir do que o Mercado Pago diz sobre ele.
 * Pode ser chamada várias vezes para o mesmo pagamento (avisos repetidos): o
 * resultado é sempre o mesmo, e o pedido nunca é marcado como pago duas vezes.
 */
export async function syncPayment(paymentId: string): Promise<SyncResult> {
  const mp: MercadoPagoPayment = await getPayment(paymentId);

  const order = mp.external_reference
    ? await prisma.order.findUnique({ where: { id: mp.external_reference } })
    : null;
  if (!order) {
    console.warn(`[pagamento] ${paymentId} não corresponde a nenhum pedido`);
    return 'ignored';
  }

  const status = toPaymentStatus(mp.status);
  const amountCents = toCents(mp.transaction_amount);
  const approvedAt = status === 'APPROVED' && mp.date_approved ? new Date(mp.date_approved) : null;
  const data = {
    status,
    statusDetail: mp.status_detail ?? null,
    method: mp.payment_method_id ?? mp.payment_type_id ?? null,
    amountCents,
    approvedAt,
  };

  // Aprovado agora pela primeira vez? (o Mercado Pago repete os avisos)
  let firstApproval = false;
  const result = await prisma.$transaction(async (tx): Promise<SyncResult> => {
    const key = { provider: 'MERCADO_PAGO' as const, providerPaymentId: String(mp.id) };
    const previous = await tx.payment.findUnique({
      where: { provider_providerPaymentId: key },
      select: { status: true },
    });
    firstApproval = status === 'APPROVED' && previous?.status !== 'APPROVED';

    // Uma linha por pagamento do Mercado Pago: cria na primeira vez, atualiza nas outras
    await tx.payment.upsert({
      where: { provider_providerPaymentId: key },
      create: { orderId: order.id, providerPaymentId: String(mp.id), ...data },
      update: data,
    });

    if (status !== 'APPROVED') return 'recorded';

    // Valor diferente do pedido (ou moeda estranha): não marca como pago sozinho
    if (amountCents !== order.totalCents || (mp.currency_id && mp.currency_id !== 'BRL')) {
      console.error(
        `[pagamento] pedido #${order.number}: pago ${amountCents} centavos, esperado ${order.totalCents}`,
      );
      return 'needs-review';
    }

    // Só muda se ainda estiver aguardando: aviso repetido não faz nada
    const { count } = await tx.order.updateMany({
      where: { id: order.id, status: 'AWAITING_PAYMENT' },
      data: { status: 'PAID', paidAt: approvedAt ?? new Date() },
    });
    if (count === 1) {
      const method = data.method ? ` (${data.method})` : '';
      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          status: 'PAID',
          note: `Pagamento aprovado pelo Mercado Pago${method}.`,
        },
      });
      return 'paid';
    }

    const current = await tx.order.findUniqueOrThrow({
      where: { id: order.id },
      select: { status: true },
    });
    if (current.status === 'CANCELED') {
      // Pagou depois do prazo (o estoque já tinha voltado): o admin decide o que fazer
      console.error(`[pagamento] pedido #${order.number} foi pago depois de cancelado`);
      return 'needs-review';
    }
    return 'recorded'; // já estava pago
  });

  // Avisa a vendedora só uma vez (avisos repetidos do Mercado Pago não mandam de novo)
  if (result === 'paid') notifySeller(paymentApprovedMessage(order, env.WEB_ORIGIN));
  if (result === 'needs-review' && firstApproval) {
    notifySeller(paymentReviewMessage(order, env.WEB_ORIGIN));
  }
  return result;
}

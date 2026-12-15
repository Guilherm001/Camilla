import type { OrderDetail } from '@loja/shared';
import { formatMoney } from '../../../lib/money';
import { trackingUrl } from '../../orders/order-progress';

// Mensagens prontas que a loja manda para a cliente pelo WhatsApp.
// O texto é montado aqui e o WhatsApp abre com ele: a vendedora revisa e envia.

export type MessageKind =
  'shipping_pending' | 'payment' | 'paid' | 'preparing' | 'shipped' | 'delivered' | 'canceled';

export const MESSAGE_LABELS: Record<MessageKind, string> = {
  shipping_pending: 'Pedido recebido (calculando o motoboy)',
  payment: 'Lembrete de pagamento',
  paid: 'Pagamento confirmado',
  preparing: 'Pedido em preparação',
  shipped: 'Pedido enviado',
  delivered: 'Pedido entregue (agradecimento)',
  canceled: 'Pedido cancelado',
};

/** A mensagem que combina com a situação atual do pedido. */
export function suggestedMessage(order: Pick<OrderDetail, 'status' | 'shippingPending'>) {
  const byStatus: Record<OrderDetail['status'], MessageKind> = {
    AWAITING_PAYMENT: order.shippingPending ? 'shipping_pending' : 'payment',
    PAID: 'paid',
    PREPARING: 'preparing',
    SHIPPED: 'shipped',
    DELIVERED: 'delivered',
    CANCELED: 'canceled',
  };
  return byStatus[order.status];
}

/** Só o primeiro nome, como numa conversa ("Ana Paula Souza" -> "Ana"). */
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? '';

type MessageOrder = Pick<
  OrderDetail,
  'number' | 'totalCents' | 'shippingCents' | 'shippingService' | 'trackingCode'
> & { customer: { name: string } };

export function buildMessage(kind: MessageKind, order: MessageOrder, origin: string) {
  const hi = `Oi, ${firstName(order.customer.name)}! Aqui é da Mylla Acessórios`;
  const n = `#${order.number}`;
  const link = `${origin}/minha-conta/pedidos/${order.number}`;

  switch (kind) {
    case 'shipping_pending':
      return `${hi} 💖\n\nRecebemos o seu pedido ${n}! Estamos calculando o valor da entrega por motoboy e já te avisamos.`;
    case 'payment':
      return [
        `${hi} 💖`,
        '',
        `Seu pedido ${n} está reservado para você. O total ficou em *${formatMoney(order.totalCents)}*${
          order.shippingCents > 0 ? ` (com o frete de ${formatMoney(order.shippingCents)})` : ''
        }.`,
        '',
        `Para finalizar, é só pagar por aqui: ${link}`,
      ].join('\n');
    case 'paid':
      return `${hi} 🎉\n\nRecebemos o pagamento do seu pedido ${n}. Já vamos separar suas peças com todo o carinho!\n\nAcompanhe por aqui: ${link}`;
    case 'preparing':
      return `${hi} ✨\n\nSeu pedido ${n} está sendo preparado e logo sai para entrega.\n\nAcompanhe por aqui: ${link}`;
    case 'shipped': {
      const via = order.shippingService ? ` pelo ${order.shippingService}` : '';
      if (!order.trackingCode) {
        return `${hi} 📦\n\nSeu pedido ${n} saiu para entrega${via}!\n\nAcompanhe por aqui: ${link}`;
      }
      return [
        `${hi} 📦`,
        '',
        `Seu pedido ${n} foi enviado${via}!`,
        `Código de rastreio: *${order.trackingCode}*`,
        '',
        `Acompanhe a entrega: ${trackingUrl(order.trackingCode)}`,
      ].join('\n');
    }
    case 'delivered':
      return `${hi} 💛\n\nSeu pedido ${n} foi entregue. Esperamos que você ame suas peças!\n\nSe puder, manda uma foto usando ou marca a gente no Instagram 📸. Obrigada pela compra!`;
    case 'canceled':
      return `${hi}.\n\nSeu pedido ${n} foi cancelado. Se foi engano ou quiser ajuda para comprar de novo, é só responder esta mensagem 💖`;
  }
}

/**
 * Link do WhatsApp para a cliente. Telefone com DDD (10 ou 11 dígitos) ganha o 55
 * do Brasil; sem telefone, o WhatsApp abre para a vendedora escolher o contato.
 */
export function customerWhatsappUrl(phone: string | null, text: string) {
  const digits = (phone ?? '').replace(/\D/g, '');
  const number = digits.length === 10 || digits.length === 11 ? `55${digits}` : '';
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

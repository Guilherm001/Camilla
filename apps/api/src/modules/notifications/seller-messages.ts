import type { OrderDetail } from '@loja/shared';

// Textos dos avisos para a vendedora. Curtos e sem dados sensíveis: só o primeiro
// nome da cliente, quantidade e valor. Endereço e CPF ficam no painel.

const money = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? '';

const panelLink = (origin: string, number: number) => `${origin}/admin/pedidos/${number}`;

type NewOrder = Pick<
  OrderDetail,
  'number' | 'totalCents' | 'shippingService' | 'shippingPending' | 'couponCode' | 'items'
> & { customer: { name: string } };

export function newOrderMessage(order: NewOrder, origin: string) {
  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const lines = [
    `🛍️ *Novo pedido #${order.number}!*`,
    `${firstName(order.customer.name)} · ${units} ${units === 1 ? 'peça' : 'peças'} · *${money(order.totalCents)}*${
      order.shippingPending ? ' (sem o frete)' : ''
    }`,
  ];
  if (order.shippingService) lines.push(`Entrega: ${order.shippingService}`);
  if (order.couponCode) lines.push(`Cupom: ${order.couponCode}`);
  if (order.shippingPending) {
    lines.push('', '🛵 Motoboy: informe o valor do frete no painel para a cliente poder pagar.');
  }
  lines.push('', `Ver no painel: ${panelLink(origin, order.number)}`);
  return lines.join('\n');
}

export function paymentApprovedMessage(
  order: { number: number; totalCents: number },
  origin: string,
) {
  return [
    `💰 *Pagamento aprovado!*`,
    `Pedido #${order.number} · ${money(order.totalCents)}`,
    'Hora de separar as peças 💖',
    '',
    `Ver no painel: ${panelLink(origin, order.number)}`,
  ].join('\n');
}

export function paymentReviewMessage(order: { number: number }, origin: string) {
  return [
    `⚠️ *Pagamento para conferir*`,
    `O pedido #${order.number} recebeu um pagamento que não bate com o pedido (valor diferente ou pedido já cancelado).`,
    'Confira no painel antes de enviar.',
    '',
    `Ver no painel: ${panelLink(origin, order.number)}`,
  ].join('\n');
}

export const TEST_MESSAGE =
  '✅ Teste da Mylla Acessórios: os avisos de pedidos estão chegando no seu WhatsApp!';

export const TEST_EMAIL_MESSAGE = [
  '✅ *Teste de aviso por e-mail*',
  'Os avisos de pedidos também estão chegando no seu e-mail.',
  'Se o WhatsApp falhar, é por aqui que você fica sabendo dos pedidos novos 💖',
].join('\n');

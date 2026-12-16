import type { Receipt } from '@loja/shared';
import { formatPhone } from '../../../lib/format';
import { formatMoney } from '../../../lib/money';
import { WHATSAPP_DISPLAY } from '../../whatsapp/whatsapp';

// Dados da loja que aparecem no comprovante (texto, imagem e PDF).

export type StoreInfo = { name: string; whatsapp: string; site: string };

export function storeInfo(origin = window.location.origin): StoreInfo {
  return {
    name: 'Mylla Acessórios',
    whatsapp: WHATSAPP_DISPLAY,
    site: origin.replace(/^https?:\/\//, ''),
  };
}

/** "2026-12-09" -> "09/12/2026" */
export const formatDay = (day: string) => day.split('-').reverse().join('/');

/** Telefone guardado só com dígitos -> "(11) 98888-7777" */
export const phoneText = (phone: string) => formatPhone(phone);

export const STATUS_TEXT: Record<Receipt['status']['tone'], string> = {
  paid: '✅',
  pending: '⏳',
  canceled: '❌',
};

/** Linha de item: "2x Anel Folhas (Dourado)" */
export const itemTitle = (item: Receipt['items'][number]) =>
  `${item.quantity}x ${item.name}${item.variantLabel ? ` (${item.variantLabel})` : ''}`;

/** O "pagamento" em uma linha: "Pix · pago em 10/12/2026" */
export function paymentLine(receipt: Receipt) {
  const paidOn =
    receipt.status.tone === 'paid' && receipt.paidOn ? formatDay(receipt.paidOn) : null;
  if (!receipt.paymentMethod) return paidOn && `Pago em ${paidOn}`;
  return paidOn ? `${receipt.paymentMethod} · pago em ${paidOn}` : receipt.paymentMethod;
}

/** O frete em uma linha (ou null se não teve) */
export function shippingValue(receipt: Receipt) {
  if (receipt.shippingPending) return 'a combinar';
  if (!receipt.address && !receipt.shippingLabel && receipt.shippingCents === 0) return null;
  return receipt.shippingCents === 0 ? 'Grátis' : formatMoney(receipt.shippingCents);
}

/**
 * Texto para colar no WhatsApp (com *negrito* e _itálico_ do próprio WhatsApp).
 * Vai para a cliente: traz os dados dela, mas nunca o CPF.
 */
export function receiptText(receipt: Receipt, store: StoreInfo) {
  const lines: string[] = [
    `🧾 *Comprovante de compra · ${store.name}*`,
    `${receipt.title} · ${formatDay(receipt.date)}`,
    `Situação: *${receipt.status.label}* ${STATUS_TEXT[receipt.status.tone]}`,
  ];

  if (receipt.customer) {
    lines.push('', `*Cliente:* ${receipt.customer.name}`);
    if (receipt.customer.phone) lines.push(`Telefone: ${phoneText(receipt.customer.phone)}`);
  }
  if (receipt.address) {
    lines.push('', '*Entrega:*', ...receipt.address);
  }

  lines.push('', '*Itens*');
  for (const item of receipt.items) {
    lines.push(`• ${itemTitle(item)}: ${formatMoney(item.totalCents)}`);
  }

  lines.push('', `Subtotal: ${formatMoney(receipt.subtotalCents)}`);
  if (receipt.discountCents > 0) {
    lines.push(`${receipt.discountLabel ?? 'Desconto'}: -${formatMoney(receipt.discountCents)}`);
  }
  const shipping = shippingValue(receipt);
  if (shipping) lines.push(`${receipt.shippingLabel ?? 'Frete'}: ${shipping}`);
  lines.push(`*Total: ${formatMoney(receipt.totalCents)}*`);

  const payment = paymentLine(receipt);
  if (payment) lines.push(`Pagamento: ${payment}`);
  if (receipt.trackingCode) lines.push(`Rastreio: ${receipt.trackingCode}`);

  lines.push(
    '',
    'Obrigada pela preferência! 💖',
    `${store.name} · WhatsApp ${store.whatsapp}`,
    store.site,
    '_Este comprovante não é documento fiscal._',
  );
  return lines.join('\n');
}

/** Nome do arquivo: "comprovante-pedido-1001" / "comprovante-venda-3" */
export const receiptFileName = (receipt: Receipt) =>
  `comprovante-${receipt.kind === 'order' ? 'pedido' : 'venda'}-${receipt.number}`;

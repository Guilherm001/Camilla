import type { CartQuote } from '@loja/shared';
import { formatMoney } from '../../lib/money';

// Atendimento pelo WhatsApp. A mensagem é montada aqui no navegador e o WhatsApp
// abre com o texto pronto: a cliente revisa e decide se envia. Nada passa pela API.

/** Número do vendedor no formato internacional, só dígitos: 55 (Brasil) + DDD + número. */
export const WHATSAPP_NUMBER = '5511948606100';
/** O mesmo número, como aparece para as pessoas. */
export const WHATSAPP_DISPLAY = '(11) 94860-6100';

const GREETING = 'Olá! Vim pelo site da Mylla Acessórios';

/** Link que abre a conversa com o vendedor (no app do celular ou no WhatsApp Web). */
export function whatsappUrl(message: string) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

/** Conversa sem produto nenhum: só para tirar dúvidas. */
export function generalMessage() {
  return `${GREETING} e gostaria de tirar uma dúvida.`;
}

type ProductInfo = {
  name: string;
  /** Variação escolhida ("Dourado · 16"), se a pessoa já escolheu */
  variantLabel: string | null;
  priceCents: number;
  url: string;
  inStock: boolean;
};

/** Interesse direto num produto, sem montar a sacola. */
export function productMessage(product: ProductInfo) {
  const name = product.variantLabel ? `${product.name} (${product.variantLabel})` : product.name;
  const intro = product.inStock
    ? `${GREETING} e tenho interesse neste produto:`
    : `${GREETING}. Este produto está esgotado no site; ele vai voltar?`;
  return [intro, '', `*${name}*`, formatMoney(product.priceCents), product.url].join('\n');
}

/** Orçamento com tudo o que está na sacola (itens indisponíveis ficam de fora). */
export function quoteMessage(cart: CartQuote) {
  const lines = cart.items
    .filter((item) => item.status !== 'unavailable' && item.productName)
    .map((item) => {
      const name = item.variantLabel
        ? `${item.productName} (${item.variantLabel})`
        : item.productName;
      return `• ${item.quantity}x ${name} — ${formatMoney(item.totalCents)}`;
    });

  return [
    `${GREETING} e gostaria de um orçamento:`,
    '',
    ...lines,
    '',
    `Subtotal: ${formatMoney(cart.subtotalCents)}`,
    `Frete: ${cart.shippingCents === 0 ? 'Grátis' : formatMoney(cart.shippingCents)}`,
    `*Total: ${formatMoney(cart.totalCents)}*`,
  ].join('\n');
}

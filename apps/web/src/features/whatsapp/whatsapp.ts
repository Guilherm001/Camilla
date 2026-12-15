import type { CartQuote, ShippingOption } from '@loja/shared';
import { formatCep } from '../../lib/format';
import { formatMoney } from '../../lib/money';
import { shippingName, shippingPrice } from '../shipping/shipping-rules';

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
export function quoteMessage(cart: CartQuote, shipping?: { option: ShippingOption; cep: string }) {
  const lines = cart.items
    .filter((item) => item.status !== 'unavailable' && item.productName)
    .map((item) => {
      const name = item.variantLabel
        ? `${item.productName} (${item.variantLabel})`
        : item.productName;
      return `• ${item.quantity}x ${name} — ${formatMoney(item.totalCents)}`;
    });

  // Com o frete calculado, ele entra no total; sem ele, o vendedor calcula na conversa
  const totals = shipping
    ? [
        `Frete (${shippingName(shipping.option)}, CEP ${formatCep(shipping.cep)}): ${shippingPrice(shipping.option)}`,
        shipping.option.priceToBeAgreed
          ? `*Total sem frete: ${formatMoney(cart.subtotalCents)}*`
          : `*Total: ${formatMoney(cart.subtotalCents + shipping.option.priceCents)}*`,
      ]
    : ['Frete: a calcular', `*Total sem frete: ${formatMoney(cart.subtotalCents)}*`];

  return [
    `${GREETING} e gostaria de um orçamento:`,
    '',
    ...lines,
    '',
    `Subtotal: ${formatMoney(cart.subtotalCents)}`,
    ...totals,
  ].join('\n');
}

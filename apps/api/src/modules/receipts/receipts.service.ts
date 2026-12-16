import {
  MANUAL_PAYMENT_LABELS,
  ORDER_STATUS_LABELS,
  SALE_CHANNEL_LABELS,
  type Receipt,
} from '@loja/shared';
import { notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { maskCpf } from '../customers/customers.service.js';
import { dayOf } from '../sales/days.js';

// Comprovante para a vendedora enviar à cliente (texto, imagem ou PDF são montados
// no painel). Não é nota fiscal: é a confirmação do que foi comprado e pago.

const CARD_BRANDS = ['visa', 'master', 'amex', 'elo', 'hipercard', 'diners', 'cabal'];

/** O que o Mercado Pago informa ("pix", "visa", "bolbradesco"...) em português. */
export function paymentMethodLabel(method: string | null) {
  if (!method) return null;
  const m = method.toLowerCase();
  if (m === 'pix' || m === 'bank_transfer') return 'Pix';
  if (m === 'account_money') return 'Saldo Mercado Pago';
  if (m === 'debit_card' || m.startsWith('deb')) return 'Cartão de débito';
  if (m === 'credit_card' || CARD_BRANDS.includes(m)) return 'Cartão de crédito';
  if (m === 'ticket' || m.startsWith('bol') || m === 'pec') return 'Boleto';
  return 'Mercado Pago';
}

export async function orderReceipt(number: number): Promise<Receipt> {
  const order = await prisma.order.findUnique({
    where: { number },
    include: {
      items: { orderBy: { id: 'asc' } },
      payments: {
        where: { status: 'APPROVED' },
        orderBy: { approvedAt: 'desc' },
        take: 1,
        select: { method: true },
      },
    },
  });
  if (!order) throw notFound('Pedido não encontrado');

  const paid = ['PAID', 'PREPARING', 'SHIPPED', 'DELIVERED'].includes(order.status);
  const tone = order.status === 'CANCELED' ? 'canceled' : paid ? 'paid' : 'pending';
  const address = [
    `${order.shipStreet}, ${order.shipNumber}${order.shipComplement ? ` - ${order.shipComplement}` : ''}`,
    `${order.shipDistrict} - ${order.shipCity}/${order.shipState}`,
    `CEP ${order.shipCep.slice(0, 5)}-${order.shipCep.slice(5)}`,
  ];

  return {
    kind: 'order',
    title: `Pedido #${order.number}`,
    number: order.number,
    date: dayOf(order.createdAt),
    status: {
      tone,
      label: paid
        ? `Pago · ${ORDER_STATUS_LABELS[order.status]}`
        : ORDER_STATUS_LABELS[order.status],
    },
    paidOn: order.paidAt ? dayOf(order.paidAt) : null,
    paymentMethod: paymentMethodLabel(order.payments[0]?.method ?? null),
    channel: 'Site',
    customer: {
      name: order.customerName,
      phone: order.customerPhone,
      email: order.customerEmail,
      cpfMasked: order.customerCpf ? maskCpf(order.customerCpf) : null,
      instagram: null,
    },
    address,
    items: order.items.map((item) => ({
      name: item.productName,
      variantLabel: item.variantLabel,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      totalCents: item.totalCents,
    })),
    subtotalCents: order.subtotalCents,
    discountCents: order.discountCents,
    discountLabel:
      order.discountCents > 0
        ? order.couponCode
          ? `Cupom ${order.couponCode}`
          : 'Desconto'
        : null,
    shippingCents: order.shippingCents,
    shippingLabel: order.shippingService || null, // nome do serviço (o "Frete" genérico fica com a tela)
    shippingPending: order.shippingPending,
    totalCents: order.totalCents,
    trackingCode: order.trackingCode,
  };
}

export async function saleReceipt(id: string): Promise<Receipt> {
  const sale = await prisma.manualSale.findUnique({
    where: { id },
    include: {
      items: { orderBy: { position: 'asc' } },
      storeCustomer: { select: { name: true, phone: true, email: true, instagram: true } },
      user: { select: { name: true, phone: true, email: true, cpf: true, deletedAt: true } },
    },
  });
  if (!sale) throw notFound('Venda não encontrada');

  const site = sale.user && !sale.user.deletedAt ? sale.user : null;
  const customer = sale.storeCustomer
    ? { ...sale.storeCustomer, cpfMasked: null }
    : site
      ? {
          name: site.name,
          phone: site.phone,
          email: site.email,
          cpfMasked: site.cpf ? maskCpf(site.cpf) : null,
          instagram: null,
        }
      : sale.customerName
        ? { name: sale.customerName, phone: null, email: null, cpfMasked: null, instagram: null }
        : null;

  return {
    kind: 'sale',
    title: `Venda nº ${sale.number}`,
    number: sale.number,
    date: dayOf(sale.soldAt),
    status: { tone: 'paid', label: 'Pago' },
    paidOn: dayOf(sale.soldAt),
    paymentMethod: MANUAL_PAYMENT_LABELS[sale.paymentMethod],
    channel: SALE_CHANNEL_LABELS[sale.channel],
    customer,
    address: null,
    items: sale.items.map((item) => ({
      name: item.productName,
      variantLabel: item.variantLabel,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      totalCents: item.totalCents,
    })),
    subtotalCents: sale.subtotalCents,
    discountCents: sale.discountCents,
    discountLabel: sale.discountCents > 0 ? 'Desconto' : null,
    shippingCents: sale.shippingCents,
    shippingLabel: sale.shippingCents > 0 ? 'Entrega' : null,
    shippingPending: false,
    totalCents: sale.totalCents,
    trackingCode: null,
  };
}

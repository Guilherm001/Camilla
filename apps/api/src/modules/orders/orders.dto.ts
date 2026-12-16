import type { OrderDetail, OrderSummary } from '@loja/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { maskCpf } from '../customers/customers.service.js';

export const orderSummarySelect = {
  id: true,
  number: true,
  status: true,
  totalCents: true,
  shippingPending: true,
  createdAt: true,
  items: { select: { quantity: true, imageUrl: true }, orderBy: { id: 'asc' } },
} satisfies Prisma.OrderSelect;

type SummaryRow = Prisma.OrderGetPayload<{ select: typeof orderSummarySelect }>;

export function toOrderSummary({ items, createdAt, ...order }: SummaryRow): OrderSummary {
  return {
    ...order,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    imageUrl: items.find((item) => item.imageUrl)?.imageUrl ?? null,
    createdAt: createdAt.toISOString(),
  };
}

export const orderDetailSelect = {
  id: true,
  number: true,
  status: true,
  subtotalCents: true,
  shippingCents: true,
  couponCode: true,
  discountCents: true,
  shippingService: true,
  shippingDaysMin: true,
  shippingDaysMax: true,
  shippingPending: true,
  totalCents: true,
  createdAt: true,
  expiresAt: true,
  paidAt: true,
  canceledAt: true,
  shippedAt: true,
  deliveredAt: true,
  trackingCode: true,
  events: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true, status: true, note: true, createdAt: true },
  },
  customerName: true,
  customerEmail: true,
  customerCpf: true,
  customerPhone: true,
  shipCep: true,
  shipStreet: true,
  shipNumber: true,
  shipComplement: true,
  shipDistrict: true,
  shipCity: true,
  shipState: true,
  items: {
    orderBy: { id: 'asc' },
    select: {
      id: true,
      productName: true,
      variantLabel: true,
      imageUrl: true,
      unitPriceCents: true,
      quantity: true,
      totalCents: true,
      // Link para a página do produto só se ele ainda estiver na vitrine
      product: { select: { slug: true, isActive: true } },
    },
  },
} satisfies Prisma.OrderSelect;

type DetailRow = Prisma.OrderGetPayload<{ select: typeof orderDetailSelect }>;

export function toOrderDetail(o: DetailRow): OrderDetail {
  return {
    id: o.id,
    number: o.number,
    status: o.status,
    subtotalCents: o.subtotalCents,
    shippingCents: o.shippingCents,
    couponCode: o.couponCode,
    discountCents: o.discountCents,
    shippingService: o.shippingService,
    shippingDays:
      o.shippingDaysMin !== null && o.shippingDaysMax !== null
        ? { min: o.shippingDaysMin, max: o.shippingDaysMax }
        : null,
    shippingPending: o.shippingPending,
    totalCents: o.totalCents,
    createdAt: o.createdAt.toISOString(),
    expiresAt: o.expiresAt?.toISOString() ?? null,
    paidAt: o.paidAt?.toISOString() ?? null,
    canceledAt: o.canceledAt?.toISOString() ?? null,
    shippedAt: o.shippedAt?.toISOString() ?? null,
    deliveredAt: o.deliveredAt?.toISOString() ?? null,
    trackingCode: o.trackingCode,
    events: o.events.map((event) => ({ ...event, createdAt: event.createdAt.toISOString() })),
    customer: {
      name: o.customerName,
      email: o.customerEmail,
      cpfMasked: o.customerCpf ? maskCpf(o.customerCpf) : null,
      phone: o.customerPhone,
    },
    shippingAddress: {
      cep: o.shipCep,
      street: o.shipStreet,
      number: o.shipNumber,
      complement: o.shipComplement,
      district: o.shipDistrict,
      city: o.shipCity,
      state: o.shipState,
    },
    items: o.items.map(({ product, ...item }) => ({
      ...item,
      productSlug: product.isActive ? product.slug : null,
    })),
  };
}

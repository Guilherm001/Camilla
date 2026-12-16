import type {
  CheckoutData,
  OrderDetail,
  OrderSummary,
  Paginated,
  orderListQuerySchema,
} from '@loja/shared';
import type { z } from 'zod';
import { Prisma } from '../../generated/prisma/client.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';
import { priceCart } from '../cart/cart.service.js';
import { quoteShipping, realShippingEnabled } from '../shipping/shipping.service.js';
import { paginate } from '../products/products.service.js';
import { applyCoupon } from '../coupons/coupons.service.js';
import { notifySeller } from '../../lib/seller-notifier.js';
import { newOrderMessage } from '../notifications/seller-messages.js';
import {
  orderDetailSelect,
  orderSummarySelect,
  toOrderDetail,
  toOrderSummary,
} from './orders.dto.js';

type ListQuery = z.output<typeof orderListQuerySchema>;

export const CART_CHANGED =
  'Alguns itens da sua sacola mudaram (preço ou estoque). Confira a sacola e tente de novo.';
const CPF_IN_USE = 'Este CPF já está cadastrado em outra conta';
/** Até quando dá para pagar um pedido feito (ou com o frete informado) agora. */
export const paymentDeadline = () =>
  new Date(Date.now() + env.ORDER_PAYMENT_WINDOW_HOURS * 60 * 60 * 1000);

export const SHIPPING_REQUIRED = 'Escolha uma opção de frete';
export const SHIPPING_CHANGED =
  'A opção de frete escolhida não está mais disponível. Escolha o frete de novo.';

/**
 * O frete do pedido, conferido de novo aqui (o preço nunca vem do navegador):
 * cota para o CEP do endereço escolhido e procura a opção que a cliente escolheu.
 * Sem o Melhor Envio, a única opção é o frete fixo, então a escolha pode vir vazia.
 */
async function chooseShipping(
  address: { cep: string; city: string; state: string },
  items: CheckoutData['items'],
  chosenId?: string,
) {
  const cart = await priceCart(items);
  if (cart.hasIssues) throw conflict(CART_CHANGED);

  const optionId = chosenId ?? (realShippingEnabled() ? undefined : 'fixo');
  if (!optionId) throw badRequest(SHIPPING_REQUIRED, { shippingOptionId: [SHIPPING_REQUIRED] });
  // A cidade do endereço já é conhecida: o motoboy é conferido sem consultar o ViaCEP
  const { options } = await quoteShipping(
    { cep: address.cep, items },
    { city: address.city, state: address.state },
  );
  const option = options.find((o) => o.id === optionId);
  if (!option) throw conflict(SHIPPING_CHANGED);
  return option;
}

/**
 * Cria o pedido. Tudo acontece numa TRANSAÇÃO: ou dá tudo certo (estoque baixado,
 * pedido criado, CPF salvo se informado), ou nada é gravado. Se a sacola mudou desde que o cliente
 * a viu (preço, estoque), o pedido é recusado e ele confere de novo.
 */
export async function createOrder(userId: string, data: CheckoutData): Promise<OrderDetail> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { name: true, email: true, phone: true, cpf: true },
  });

  // CPF é OPCIONAL (a loja não emite nota fiscal e muita gente prefere não informar).
  // O do perfil vale; se ainda não tem e a cliente informou agora, fica salvo no perfil.
  const cpf = user.cpf ?? data.cpf ?? null;
  const saveCpf = !user.cpf && cpf !== null;
  if (saveCpf) {
    const owner = await prisma.user.findUnique({ where: { cpf }, select: { id: true } });
    if (owner && owner.id !== userId) throw conflict(CPF_IN_USE, { cpf: [CPF_IN_USE] });
  }

  // O endereço precisa ser DESTE cliente
  const address = await prisma.address.findFirst({ where: { id: data.addressId, userId } });
  if (!address) {
    throw badRequest('Endereço não encontrado', { addressId: ['Escolha um endereço da lista'] });
  }

  // Fora da transação: a cotação pode consultar a internet (Melhor Envio)
  const shipping = await chooseShipping(address, data.items, data.shippingOptionId);

  try {
    const orderId = await prisma.$transaction(async (tx) => {
      // 1. Preços e estoque conferidos DENTRO da transação
      const cart = await priceCart(data.items, tx);
      if (cart.hasIssues) throw conflict(CART_CHANGED);

      // Cupom: conferido de novo aqui, com o cupom travado (limite de usos)
      const coupon = data.couponCode
        ? await applyCoupon(tx, userId, data.couponCode, cart.subtotalCents, { lock: true })
        : null;
      const discountCents = coupon?.discountCents ?? 0;

      // O total que a cliente viu precisa bater: itens - desconto + o frete escolhido
      const totalCents = cart.subtotalCents - discountCents + shipping.priceCents;
      if (totalCents !== data.expectedTotalCents) throw conflict(CART_CHANGED);

      // 2. Baixa no estoque. O "stock >= quantidade" no WHERE é o que impede vender a
      //    mesma peça duas vezes: se duas compras chegam juntas, o banco faz uma
      //    esperar a outra, e a segunda não encontra mais estoque (count = 0).
      //    Ordenar pelo id evita que duas compras travem uma à outra (deadlock).
      const lines = [...cart.lines].sort((a, b) => a.variantId.localeCompare(b.variantId));
      for (const line of lines) {
        const { count } = await tx.productVariant.updateMany({
          where: { id: line.variantId, isActive: true, stock: { gte: line.quantity } },
          data: { stock: { decrement: line.quantity } },
        });
        if (count === 0) throw conflict(CART_CHANGED);
      }

      if (saveCpf) await tx.user.update({ where: { id: userId }, data: { cpf } });

      // 3. O pedido, com a cópia dos dados deste momento
      const order = await tx.order.create({
        data: {
          userId,
          // Motoboy a combinar: o prazo para pagar só começa quando a loja informar o frete
          expiresAt: shipping.priceToBeAgreed ? null : paymentDeadline(),
          shippingPending: shipping.priceToBeAgreed,
          subtotalCents: cart.subtotalCents,
          shippingCents: shipping.priceCents,
          couponId: coupon?.coupon.id ?? null,
          couponCode: coupon?.coupon.code ?? null,
          discountCents,
          totalCents,
          shippingService: shipping.carrier
            ? `${shipping.carrier} ${shipping.name}`
            : shipping.name,
          shippingDaysMin: shipping.days?.min ?? null,
          shippingDaysMax: shipping.days?.max ?? null,
          customerName: user.name,
          customerEmail: user.email,
          customerCpf: cpf,
          customerPhone: user.phone,
          shipCep: address.cep,
          shipStreet: address.street,
          shipNumber: address.number,
          shipComplement: address.complement,
          shipDistrict: address.district,
          shipCity: address.city,
          shipState: address.state,
          events: {
            create: {
              status: 'AWAITING_PAYMENT',
              note: shipping.priceToBeAgreed
                ? 'Pedido recebido. A loja vai informar o valor da entrega por motoboy.'
                : 'Pedido recebido.',
            },
          },
          items: {
            create: cart.lines.map((line) => ({
              productId: line.productId!,
              variantId: line.variantId,
              productName: line.productName!,
              variantLabel: line.variantLabel,
              sku: line.sku!,
              imageUrl: line.image?.url ?? null,
              unitPriceCents: line.unitPriceCents,
              quantity: line.quantity,
              totalCents: line.totalCents,
            })),
          },
        },
        select: { id: true },
      });
      return order.id;
    });

    const created = toOrderDetail(
      await prisma.order.findUniqueOrThrow({ where: { id: orderId }, select: orderDetailSelect }),
    );
    // Avisa a vendedora no WhatsApp (sem esperar: a compra não depende disso)
    notifySeller(newOrderMessage(created, env.WEB_ORIGIN));
    return created;
  } catch (error) {
    // Outro cadastro pegou o mesmo CPF no meio do caminho
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw conflict(CPF_IN_USE, { cpf: [CPF_IN_USE] });
    }
    throw error;
  }
}

/** "Meus pedidos": só os do cliente logado, dos mais novos para os mais antigos. */
export async function listMyOrders(
  userId: string,
  query: ListQuery,
): Promise<Paginated<OrderSummary>> {
  const where = { userId };
  const [total, rows] = await prisma.$transaction([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      select: orderSummarySelect,
      orderBy: { number: 'desc' },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return paginate(rows.map(toOrderSummary), total, query.page, query.pageSize);
}

/** Um pedido do cliente pelo número (#1001). Pedido de outra pessoa responde 404. */
export async function getMyOrder(userId: string, number: number): Promise<OrderDetail> {
  const order = await prisma.order.findFirst({
    where: { number, userId },
    select: orderDetailSelect,
  });
  if (!order) throw notFound('Pedido não encontrado');
  return toOrderDetail(order);
}

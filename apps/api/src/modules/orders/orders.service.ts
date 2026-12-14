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
import { paginate } from '../products/products.service.js';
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
const CPF_REQUIRED = 'Informe seu CPF para emitirmos a nota fiscal';

/**
 * Cria o pedido. Tudo acontece numa TRANSAÇÃO: ou dá tudo certo (estoque baixado,
 * pedido criado, CPF salvo), ou nada é gravado. Se a sacola mudou desde que o cliente
 * a viu (preço, estoque), o pedido é recusado e ele confere de novo.
 */
export async function createOrder(userId: string, data: CheckoutData): Promise<OrderDetail> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { name: true, email: true, phone: true, cpf: true },
  });

  // CPF: o do perfil vale; se ainda não tem, o informado agora é salvo no perfil.
  const cpf = user.cpf ?? data.cpf;
  if (!cpf) throw badRequest(CPF_REQUIRED, { cpf: [CPF_REQUIRED] });
  if (!user.cpf) {
    const owner = await prisma.user.findUnique({ where: { cpf }, select: { id: true } });
    if (owner && owner.id !== userId) throw conflict(CPF_IN_USE, { cpf: [CPF_IN_USE] });
  }

  // O endereço precisa ser DESTE cliente
  const address = await prisma.address.findFirst({ where: { id: data.addressId, userId } });
  if (!address) {
    throw badRequest('Endereço não encontrado', { addressId: ['Escolha um endereço da lista'] });
  }

  try {
    const orderId = await prisma.$transaction(async (tx) => {
      // 1. Preços e estoque conferidos DENTRO da transação
      const cart = await priceCart(data.items, tx);
      if (cart.hasIssues || cart.totalCents !== data.expectedTotalCents) {
        throw conflict(CART_CHANGED);
      }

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

      if (!user.cpf) await tx.user.update({ where: { id: userId }, data: { cpf } });

      // 3. O pedido, com a cópia dos dados deste momento
      const order = await tx.order.create({
        data: {
          userId,
          expiresAt: new Date(Date.now() + env.ORDER_PAYMENT_WINDOW_HOURS * 60 * 60 * 1000),
          subtotalCents: cart.subtotalCents,
          shippingCents: cart.shippingCents,
          totalCents: cart.totalCents,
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
          events: { create: { status: 'AWAITING_PAYMENT', note: 'Pedido recebido.' } },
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

    return toOrderDetail(
      await prisma.order.findUniqueOrThrow({ where: { id: orderId }, select: orderDetailSelect }),
    );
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

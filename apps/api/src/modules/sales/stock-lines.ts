import { variantLabel } from '@loja/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { badRequest, conflict } from '../../lib/errors.js';

type Tx = Prisma.TransactionClient;

export type VariantInfo = {
  id: string;
  productId: string;
  productName: string;
  label: string | null;
};

/**
 * Busca as variações escolhidas (com o nome do produto). Alguma sumiu: 400
 * (com allowMissing, só deixa de fora as que não existem mais).
 */
export async function loadVariants(tx: Tx, ids: string[], { allowMissing = false } = {}) {
  const unique = [...new Set(ids)];
  const rows = await tx.productVariant.findMany({
    where: { id: { in: unique } },
    select: {
      id: true,
      color: true,
      size: true,
      model: true,
      product: { select: { id: true, name: true } },
    },
  });
  if (!allowMissing && rows.length !== unique.length) {
    throw badRequest('Uma das peças escolhidas não existe mais. Atualize a página.');
  }
  return new Map<string, VariantInfo>(
    rows.map((v) => [
      v.id,
      { id: v.id, productId: v.product.id, productName: v.product.name, label: variantLabel(v) },
    ]),
  );
}

/** Soma as quantidades por variação (a mesma peça pode aparecer em duas linhas). */
export function quantitiesByVariant(lines: { variantId?: string | null; quantity: number }[]) {
  const totals = new Map<string, number>();
  for (const line of lines) {
    if (line.variantId)
      totals.set(line.variantId, (totals.get(line.variantId) ?? 0) + line.quantity);
  }
  return totals;
}

const describe = (v: VariantInfo) => (v.label ? `${v.productName} (${v.label})` : v.productName);

/**
 * Tira peças do estoque. Só tira se houver o bastante (a conferência e a baixa são
 * uma operação só no banco, então duas vendas ao mesmo tempo não deixam negativo).
 */
export async function takeFromStock(
  tx: Tx,
  quantities: Map<string, number>,
  variants: Map<string, VariantInfo>,
  message: (name: string, available: number) => string,
) {
  for (const [variantId, quantity] of quantities) {
    const { count } = await tx.productVariant.updateMany({
      where: { id: variantId, stock: { gte: quantity } },
      data: { stock: { decrement: quantity } },
    });
    if (count === 0) {
      const current = await tx.productVariant.findUnique({
        where: { id: variantId },
        select: { stock: true },
      });
      throw conflict(message(describe(variants.get(variantId)!), current?.stock ?? 0));
    }
  }
}

/** Devolve peças ao estoque (variações que foram apagadas do produto são ignoradas). */
export async function returnToStock(tx: Tx, quantities: Map<string, number>) {
  for (const [variantId, quantity] of quantities) {
    await tx.productVariant.updateMany({
      where: { id: variantId },
      data: { stock: { increment: quantity } },
    });
  }
}

import { MAX_ADDRESSES, type AddressData } from '@loja/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { badRequest, notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';

// Regras dos endereços:
// - Cada cliente só enxerga e altera os PRÓPRIOS endereços: toda consulta filtra por userId.
//   Endereço de outra pessoa responde 404 (como se não existisse), sem revelar nada.
// - Sempre existe exatamente UM endereço padrão (se houver algum endereço).

const addressSelect = {
  id: true,
  label: true,
  cep: true,
  street: true,
  number: true,
  complement: true,
  district: true,
  city: true,
  state: true,
  isDefault: true,
} satisfies Prisma.AddressSelect;

const ADDRESS_NOT_FOUND = 'Endereço não encontrado';

export function listAddresses(userId: string) {
  return prisma.address.findMany({
    where: { userId },
    select: addressSelect,
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
  });
}

export async function createAddress(userId: string, data: AddressData) {
  // Transação: as operações acontecem todas ou nenhuma.
  return prisma.$transaction(async (tx) => {
    const count = await tx.address.count({ where: { userId } });
    if (count >= MAX_ADDRESSES) {
      throw badRequest(`Você pode ter no máximo ${MAX_ADDRESSES} endereços`);
    }

    const isDefault = data.isDefault || count === 0; // o primeiro endereço é sempre o padrão
    if (isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });

    return tx.address.create({
      data: { ...data, isDefault, userId },
      select: addressSelect,
    });
  });
}

export async function updateAddress(userId: string, addressId: string, data: AddressData) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({ where: { id: addressId, userId } });
    if (!existing) throw notFound(ADDRESS_NOT_FOUND);

    if (data.isDefault) {
      await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    }

    return tx.address.update({
      where: { id: addressId },
      // Desmarcar o padrão não tem efeito: para trocar, marque OUTRO endereço como padrão.
      data: { ...data, isDefault: data.isDefault || existing.isDefault },
      select: addressSelect,
    });
  });
}

export async function deleteAddress(userId: string, addressId: string) {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({ where: { id: addressId, userId } });
    if (!existing) throw notFound(ADDRESS_NOT_FOUND);

    await tx.address.delete({ where: { id: addressId } });

    // Apagou o padrão? O endereço mais antigo que sobrou vira o novo padrão.
    if (existing.isDefault) {
      const next = await tx.address.findFirst({ where: { userId }, orderBy: { createdAt: 'asc' } });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
  });
}

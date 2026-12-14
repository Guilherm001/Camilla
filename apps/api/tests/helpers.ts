import type { Role } from '@loja/shared';
import { hashPassword } from '../src/lib/password.js';
import { prisma } from '../src/lib/prisma.js';

/** Apaga todos os dados do banco de testes (chamar no beforeEach). */
export async function resetDatabase() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "ProductImage", "ProductVariant", "Product", "Category", "Address", "User" CASCADE',
  );
}

export const DEFAULT_PASSWORD = 'Senha12345';

export async function createUser(data: { email: string; role?: Role; deletedAt?: Date }) {
  return prisma.user.create({
    data: {
      name: 'Usuária Teste',
      phone: '11999998888',
      passwordHash: await hashPassword(DEFAULT_PASSWORD),
      ...data,
    },
  });
}

export { prisma };

import request from 'supertest';
import type { Role } from '@loja/shared';
import { app } from '../src/app.js';
import { hashPassword } from '../src/lib/password.js';
import { prisma } from '../src/lib/prisma.js';

/** Apaga todos os dados do banco de testes (chamar no beforeEach). */
export async function resetDatabase() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "Expense", "PurchaseItem", "Purchase", "ManualSaleItem", "ManualSale", "StoreCustomer", "Coupon", "Collection", "HomeBanner", "PasswordResetToken", "StoreSettings", "OrderEvent", "Payment", "OrderItem", "Order", "ProductImage", "ProductVariant", "Product", "Category", "Address", "User" CASCADE',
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

/** Cria um usuário e devolve um "navegador de teste" (agent) já logado com ele. */
export async function loggedAgent(email: string, role: Role = 'CUSTOMER') {
  const user = await createUser({ email, role });
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password: DEFAULT_PASSWORD });
  if (res.status !== 200) throw new Error(`Login de teste falhou: ${res.status}`);
  return { agent, user };
}

export { prisma };

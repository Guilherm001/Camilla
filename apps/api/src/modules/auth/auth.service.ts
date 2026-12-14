import type { LoginInput, RegisterData } from '@loja/shared';
import { Prisma } from '../../generated/prisma/client.js';
import { conflict, unauthorized } from '../../lib/errors.js';
import { getDummyHash, hashPassword, verifyPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';
import { publicUserSelect, toPublicUser } from '../users/user.dto.js';

// O "service" tem a regra de negócio e fala com o banco.
// Ele não sabe nada de HTTP (req/res) — isso fica no controller.

const EMAIL_IN_USE = 'Este e-mail já está cadastrado';
const INVALID_CREDENTIALS = 'E-mail ou senha inválidos';

export async function register(data: RegisterData) {
  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) throw conflict(EMAIL_IN_USE);

  try {
    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        passwordHash: await hashPassword(data.password),
        // role não é informado: o padrão do banco é CUSTOMER.
        // Ninguém consegue se cadastrar como ADMIN pela API.
      },
      select: publicUserSelect,
    });
    return toPublicUser(user);
  } catch (error) {
    // Dois cadastros com o mesmo e-mail ao mesmo tempo: o índice único do banco barra o segundo.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw conflict(EMAIL_IN_USE);
    }
    throw error;
  }
}

export async function login({ email, password }: LoginInput) {
  const user = await prisma.user.findFirst({
    where: { email, deletedAt: null },
    select: { ...publicUserSelect, passwordHash: true },
  });

  // Mesmo se o e-mail não existir, verificamos uma senha (contra um hash falso)
  // para a resposta levar o mesmo tempo. E a mensagem de erro é sempre a mesma:
  // não dizemos se o que está errado é o e-mail ou a senha.
  const passwordOk = await verifyPassword(user?.passwordHash ?? (await getDummyHash()), password);
  if (!user || !passwordOk) throw unauthorized(INVALID_CREDENTIALS);

  const { passwordHash: _, ...publicUser } = user;
  return toPublicUser(publicUser);
}

export async function getMe(userId: string) {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: publicUserSelect,
  });
  if (!user) throw unauthorized();
  return toPublicUser(user);
}

import type { PublicUser } from '@loja/shared';
import type { Prisma } from '../../generated/prisma/client.js';

// "DTO" = Data Transfer Object: o formato em que um dado sai da API.
// Usar um `select` fixo garante que o passwordHash nunca é nem buscado do banco
// quando a intenção é devolver o usuário para o front.
export const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  phone: true,
  cpf: true,
  birthDate: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

type PublicUserRow = Prisma.UserGetPayload<{ select: typeof publicUserSelect }>;

export function toPublicUser(user: PublicUserRow): PublicUser {
  return {
    ...user,
    birthDate: user.birthDate ? user.birthDate.toISOString().slice(0, 10) : null,
    createdAt: user.createdAt.toISOString(),
  };
}

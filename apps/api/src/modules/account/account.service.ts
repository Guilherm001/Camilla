import { randomBytes } from 'node:crypto';
import type {
  ChangeEmailInput,
  ChangePasswordInput,
  DeleteAccountInput,
  UpdateProfileData,
} from '@loja/shared';
import { Prisma } from '../../generated/prisma/client.js';
import { conflict, unauthorized, wrongCurrentPassword } from '../../lib/errors.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';
import { publicUserSelect, toPublicUser } from '../users/user.dto.js';

// Ações do cliente sobre a PRÓPRIA conta. O userId sempre vem da sessão
// (req.user.id), nunca do corpo da requisição — então ninguém altera a conta de outro.

const isUniqueError = (error: unknown, field: string) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002' &&
  JSON.stringify(error.meta ?? {}).includes(field);

/** Confere a senha atual antes de ações sensíveis (trocar e-mail/senha, excluir conta). */
async function assertCurrentPassword(userId: string, currentPassword: string) {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: { passwordHash: true },
  });
  if (!user) throw unauthorized();
  if (!(await verifyPassword(user.passwordHash, currentPassword))) throw wrongCurrentPassword();
}

export async function updateProfile(userId: string, data: UpdateProfileData) {
  try {
    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        name: data.name,
        phone: data.phone,
        cpf: data.cpf,
        birthDate: data.birthDate ? new Date(`${data.birthDate}T00:00:00Z`) : null,
      },
      select: publicUserSelect,
    });
    return toPublicUser(user);
  } catch (error) {
    if (isUniqueError(error, 'cpf')) {
      const message = 'Este CPF já está cadastrado em outra conta';
      throw conflict(message, { cpf: [message] });
    }
    throw error;
  }
}

export async function changeEmail(userId: string, { email, currentPassword }: ChangeEmailInput) {
  await assertCurrentPassword(userId, currentPassword);
  const message = 'Este e-mail já está cadastrado';

  const owner = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (owner && owner.id !== userId) throw conflict(message, { email: [message] });

  try {
    const user = await prisma.user.update({
      where: { id: userId },
      data: { email },
      select: publicUserSelect,
    });
    return toPublicUser(user);
  } catch (error) {
    if (isUniqueError(error, 'email')) throw conflict(message, { email: [message] });
    throw error;
  }
}

/** Troca a senha e derruba as sessões de TODOS os aparelhos (a versão de sessão muda). */
export async function changePassword(
  userId: string,
  { currentPassword, newPassword }: ChangePasswordInput,
) {
  await assertCurrentPassword(userId, currentPassword);
  await prisma.user.update({
    where: { id: userId },
    data: {
      passwordHash: await hashPassword(newPassword),
      sessionVersion: { increment: 1 },
    },
  });
}

/**
 * Exclusão da conta (direito do titular pela LGPD).
 * Os dados pessoais são apagados ou trocados por valores sem significado
 * ("anonimização"). A linha do usuário continua existindo para que pedidos
 * futuros (obrigação fiscal) não fiquem "órfãos" — mas sem nada que identifique a pessoa.
 */
export async function deleteAccount(userId: string, { currentPassword }: DeleteAccountInput) {
  await assertCurrentPassword(userId, currentPassword);

  await prisma.$transaction([
    prisma.address.deleteMany({ where: { userId } }),
    prisma.passwordResetToken.deleteMany({ where: { userId } }),
    prisma.user.update({
      where: { id: userId },
      data: {
        name: 'Conta excluída',
        email: `excluido-${userId}@conta-excluida.invalid`,
        phone: null,
        cpf: null,
        birthDate: null,
        // senha aleatória que ninguém conhece: impossível entrar de novo
        passwordHash: await hashPassword(randomBytes(32).toString('hex')),
        deletedAt: new Date(),
        sessionVersion: { increment: 1 },
      },
    }),
  ]);
}

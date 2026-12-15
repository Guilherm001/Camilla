import { createHash, randomBytes } from 'node:crypto';
import type { ResetPasswordInput } from '@loja/shared';
import { env } from '../../config/env.js';
import { AppError, badRequest } from '../../lib/errors.js';
import { escapeHtml } from '../../lib/html.js';
import { mail, type MailMessage } from '../../lib/mailer.js';
import { hashPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';

// "Esqueci minha senha":
// 1. A pessoa informa o e-mail. Se houver conta, ela recebe um link com um código
//    aleatório (só o HASH do código fica no banco).
// 2. Pelo link, ela escolhe a senha nova. O link vale UMA vez e por 1 hora; ao usar,
//    a senha muda e todas as sessões abertas em outros aparelhos caem.

/** Por quanto tempo o link vale. */
export const RESET_LINK_TTL_MINUTES = 60;
/** Intervalo mínimo entre dois e-mails para a mesma conta (evita encher a caixa de alguém). */
export const RESET_COOLDOWN_SECONDS = 60;

export const INVALID_RESET_LINK =
  'Este link não vale mais. Ele pode ter vencido ou já ter sido usado. Peça um novo.';
const RESET_UNAVAILABLE =
  'A recuperação de senha está indisponível no momento. Fale com a loja pelo WhatsApp.';

/** O site mostra "Esqueci minha senha" só quando dá para enviar o e-mail. */
export const isPasswordResetAvailable = () => mail.mailer !== null;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/**
 * Pede o link. Não diz se o e-mail tem conta (a resposta é sempre a mesma), para
 * ninguém usar esta tela para descobrir quem é cliente da loja.
 */
export async function requestPasswordReset(email: string) {
  const mailer = mail.mailer;
  if (!mailer) throw new AppError(503, RESET_UNAVAILABLE);

  const user = await prisma.user.findFirst({
    where: { email, deletedAt: null },
    select: { id: true, name: true, email: true },
  });
  if (!user) return;

  // Pediu de novo em menos de 1 minuto: o e-mail anterior ainda vale
  const recent = await prisma.passwordResetToken.findFirst({
    where: {
      userId: user.id,
      usedAt: null,
      createdAt: { gt: new Date(Date.now() - RESET_COOLDOWN_SECONDS * 1000) },
    },
    select: { id: true },
  });
  if (recent) return;

  const token = randomBytes(32).toString('base64url');
  await prisma.$transaction([
    // Só o link mais novo vale: os anteriores são apagados
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
    prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + RESET_LINK_TTL_MINUTES * 60 * 1000),
      },
    }),
  ]);

  // O código vai depois do "#": essa parte do endereço não é enviada ao servidor,
  // então não aparece nos registros (logs) de acesso do site.
  const link = `${env.WEB_ORIGIN}/redefinir-senha#${token}`;

  // Não esperamos o envio terminar: assim a resposta não fica mais lenta quando
  // o e-mail existe (o que entregaria quem tem conta pelo tempo de resposta).
  mailer.send(resetEmail(user, link)).catch((error: unknown) => {
    console.error('Falha ao enviar o e-mail de recuperação de senha:', error);
  });
}

/**
 * Troca a senha pelo link. Devolve o id da usuária para a API já deixá-la logada.
 * Derruba as sessões abertas em todos os aparelhos (a versão de sessão muda).
 */
export async function resetPassword({ token, password }: ResetPasswordInput) {
  const tokenHash = hashToken(token);
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      userId: true,
      expiresAt: true,
      usedAt: true,
      user: { select: { deletedAt: true } },
    },
  });
  const now = new Date();
  if (!record || record.usedAt || record.expiresAt <= now || record.user.deletedAt) {
    throw badRequest(INVALID_RESET_LINK);
  }

  const passwordHash = await hashPassword(password);

  await prisma.$transaction(async (tx) => {
    // "Usa" o link só se ninguém tiver usado no meio tempo (dois cliques ao mesmo tempo)
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: record.id, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (claimed.count === 0) throw badRequest(INVALID_RESET_LINK);

    await tx.user.update({
      where: { id: record.userId },
      data: { passwordHash, sessionVersion: { increment: 1 } },
    });
    await tx.passwordResetToken.deleteMany({
      where: { userId: record.userId, id: { not: record.id } },
    });
  });

  return record.userId;
}

function resetEmail(user: { name: string; email: string }, link: string): MailMessage {
  const firstName = user.name.split(' ')[0] ?? user.name;
  const subject = 'Mylla Acessórios: criar uma nova senha';
  const text = [
    `Olá, ${firstName}!`,
    '',
    'Recebemos um pedido para criar uma nova senha na sua conta da Mylla Acessórios.',
    'Para escolher a senha nova, abra o link abaixo:',
    '',
    link,
    '',
    `O link vale por ${RESET_LINK_TTL_MINUTES} minutos e só pode ser usado uma vez.`,
    'Se não foi você que pediu, ignore este e-mail: a sua senha continua a mesma.',
  ].join('\n');

  const html = `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;padding:24px;background:#fdf2f6;font-family:Arial,Helvetica,sans-serif;color:#292524">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px">
      <p style="margin:0 0 16px;font-size:20px;font-weight:bold;color:#be185d">Mylla Acessórios</p>
      <p style="margin:0 0 12px">Olá, ${escapeHtml(firstName)}!</p>
      <p style="margin:0 0 24px">Recebemos um pedido para criar uma nova senha na sua conta.</p>
      <p style="margin:0 0 24px;text-align:center">
        <a href="${escapeHtml(link)}" style="display:inline-block;background:#be185d;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:999px">Criar nova senha</a>
      </p>
      <p style="margin:0 0 8px;font-size:14px;color:#57534e">O link vale por ${RESET_LINK_TTL_MINUTES} minutos e só pode ser usado uma vez.</p>
      <p style="margin:0;font-size:14px;color:#57534e">Se não foi você que pediu, ignore este e-mail: a sua senha continua a mesma.</p>
    </div>
  </body>
</html>`;

  return { to: user.email, subject, text, html };
}

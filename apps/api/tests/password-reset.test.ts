import { createHash } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import {
  ConsoleMailer,
  MemoryMailer,
  ResendMailer,
  createMailer,
  mail,
} from '../src/lib/mailer.js';
import { INVALID_RESET_LINK } from '../src/modules/auth/password-reset.service.js';
import { DEFAULT_PASSWORD, createUser, loggedAgent, prisma, resetDatabase } from './helpers.js';

const NEW_PASSWORD = 'NovaSenha2026';
const testMailer = new MemoryMailer();
const outbox = () => testMailer.outbox;

/** O código que veio no link do último e-mail. */
function tokenFromLastEmail() {
  const text = outbox().at(-1)?.text ?? '';
  const match = /\/redefinir-senha#([\w-]+)/.exec(text);
  if (!match) throw new Error('Nenhum link de recuperação no e-mail');
  return match[1]!;
}

const forgot = (email: string) => request(app).post('/api/auth/forgot-password').send({ email });
const reset = (token: string, password = NEW_PASSWORD) =>
  request(app).post('/api/auth/reset-password').send({ token, password });
const login = (email: string, password: string) =>
  request(app).post('/api/auth/login').send({ email, password });

beforeEach(async () => {
  await resetDatabase();
  testMailer.outbox = [];
  mail.mailer = testMailer;
});
afterAll(() => prisma.$disconnect());

describe('GET /api/auth/options', () => {
  it('diz que a recuperação de senha está ligada quando há como enviar e-mail', async () => {
    const res = await request(app).get('/api/auth/options');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ passwordReset: true });
  });

  it('sem serviço de e-mail, fica desligada e o pedido de link é recusado', async () => {
    mail.mailer = null;
    await createUser({ email: 'ana@exemplo.com' });

    expect((await request(app).get('/api/auth/options')).body).toEqual({ passwordReset: false });
    const res = await forgot('ana@exemplo.com');
    expect(res.status).toBe(503);
    expect(res.body.error.message).toMatch(/indisponível/);
  });
});

describe('POST /api/auth/forgot-password', () => {
  it('envia o link para quem tem conta e guarda só o hash do código', async () => {
    await createUser({ email: 'ana@exemplo.com' });

    const res = await forgot('  Ana@Exemplo.com ');
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ ok: true });

    expect(outbox()).toHaveLength(1);
    const email = outbox()[0]!;
    expect(email.to).toBe('ana@exemplo.com');
    expect(email.subject).toMatch(/nova senha/);
    expect(email.text).toContain('http://localhost:5173/redefinir-senha#');
    expect(email.html).toContain('Criar nova senha');

    const token = tokenFromLastEmail();
    const [saved] = await prisma.passwordResetToken.findMany();
    expect(saved!.tokenHash).toBe(createHash('sha256').update(token).digest('hex'));
    expect(saved!.tokenHash).not.toContain(token);
    // Vale por 1 hora
    const minutes = (saved!.expiresAt.getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(58);
    expect(minutes).toBeLessThanOrEqual(60);
  });

  it('responde igual para e-mail sem conta, sem mandar nada', async () => {
    const res = await forgot('ninguem@exemplo.com');
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ ok: true });
    expect(outbox()).toHaveLength(0);
  });

  it('não manda link para conta excluída', async () => {
    await createUser({ email: 'ana@exemplo.com', deletedAt: new Date() });
    expect((await forgot('ana@exemplo.com')).status).toBe(202);
    expect(outbox()).toHaveLength(0);
  });

  it('não manda dois e-mails em menos de 1 minuto; depois disso, só o link novo vale', async () => {
    await createUser({ email: 'ana@exemplo.com' });
    await forgot('ana@exemplo.com');
    await forgot('ana@exemplo.com');
    expect(outbox()).toHaveLength(1);
    const firstToken = tokenFromLastEmail();

    // Faz de conta que o primeiro pedido foi há 2 minutos
    await prisma.passwordResetToken.updateMany({
      data: { createdAt: new Date(Date.now() - 2 * 60_000) },
    });
    await forgot('ana@exemplo.com');
    expect(outbox()).toHaveLength(2);
    expect(await prisma.passwordResetToken.count()).toBe(1);

    expect((await reset(firstToken)).status).toBe(400);
    expect((await reset(tokenFromLastEmail())).status).toBe(200);
  });

  it('valida o e-mail', async () => {
    const res = await forgot('isso-nao-e-email');
    expect(res.status).toBe(400);
    expect(res.body.error.fields.email).toBeDefined();
  });

  it('escapa o nome no HTML do e-mail', async () => {
    await prisma.user.create({
      data: {
        name: '<b>Ana</b> Souza',
        email: 'ana@exemplo.com',
        passwordHash: 'x',
      },
    });
    await forgot('ana@exemplo.com');
    expect(outbox()[0]!.html).toContain('&lt;b&gt;Ana&lt;/b&gt;');
    expect(outbox()[0]!.html).not.toContain('<b>Ana</b>');
  });
});

describe('POST /api/auth/reset-password', () => {
  it('troca a senha, já entra logada e derruba as sessões antigas', async () => {
    const { agent: oldSession } = await loggedAgent('ana@exemplo.com');
    await forgot('ana@exemplo.com');
    const token = tokenFromLastEmail();

    const res = await reset(token);
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: 'ana@exemplo.com' });
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
    expect(String(res.headers['set-cookie'])).toMatch(/mylla_session=/);

    // A sessão que estava aberta em outro aparelho caiu
    expect((await oldSession.get('/api/auth/me')).status).toBe(401);
    // Senha nova vale; a antiga não
    expect((await login('ana@exemplo.com', NEW_PASSWORD)).status).toBe(200);
    expect((await login('ana@exemplo.com', DEFAULT_PASSWORD)).status).toBe(401);
  });

  it('o link vale uma vez só', async () => {
    await createUser({ email: 'ana@exemplo.com' });
    await forgot('ana@exemplo.com');
    const token = tokenFromLastEmail();

    expect((await reset(token)).status).toBe(200);
    const again = await reset(token, 'OutraSenha2026');
    expect(again.status).toBe(400);
    expect(again.body.error.message).toBe(INVALID_RESET_LINK);
    expect((await login('ana@exemplo.com', NEW_PASSWORD)).status).toBe(200);
  });

  it('dois cliques ao mesmo tempo: só um troca a senha', async () => {
    await createUser({ email: 'ana@exemplo.com' });
    await forgot('ana@exemplo.com');
    const token = tokenFromLastEmail();

    const results = await Promise.all([
      reset(token, 'PrimeiraSenha1'),
      reset(token, 'SegundaSenha2'),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
  });

  it('link vencido não vale', async () => {
    await createUser({ email: 'ana@exemplo.com' });
    await forgot('ana@exemplo.com');
    await prisma.passwordResetToken.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const res = await reset(tokenFromLastEmail());
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe(INVALID_RESET_LINK);
    expect((await login('ana@exemplo.com', DEFAULT_PASSWORD)).status).toBe(200);
  });

  it('código inventado ou mal formado não vale', async () => {
    expect((await reset('a'.repeat(43))).body.error.message).toBe(INVALID_RESET_LINK);
    expect((await reset('<script>')).status).toBe(400);
  });

  it('a senha nova segue as mesmas regras do cadastro', async () => {
    await createUser({ email: 'ana@exemplo.com' });
    await forgot('ana@exemplo.com');
    const res = await reset(tokenFromLastEmail(), 'curta');
    expect(res.status).toBe(400);
    expect(res.body.error.fields.password).toBeDefined();
    // O link continua valendo para uma senha boa
    expect((await reset(tokenFromLastEmail())).status).toBe(200);
  });

  it('conta excluída: o link deixa de existir', async () => {
    const { agent } = await loggedAgent('ana@exemplo.com');
    await forgot('ana@exemplo.com');
    const token = tokenFromLastEmail();

    const del = await agent.delete('/api/me').send({ currentPassword: DEFAULT_PASSWORD });
    expect(del.status).toBe(204);
    expect(await prisma.passwordResetToken.count()).toBe(0);
    expect((await reset(token)).status).toBe(400);
  });
});

describe('createMailer', () => {
  const RESEND_KEY = 're_123456789';
  const OWN_DOMAIN = 'Mylla Acessórios <contato@myllaacessorios.com.br>';

  it('desenvolvimento escreve no terminal e os testes guardam na memória', () => {
    expect(createMailer('development')).toBeInstanceOf(ConsoleMailer);
    expect(createMailer('test')).toBeInstanceOf(MemoryMailer);
  });

  it('produção sem Resend fica sem e-mail (recuperação de senha escondida)', () => {
    expect(createMailer('production', { MAIL_FROM: OWN_DOMAIN })).toBeNull();
  });

  it('produção com o remetente de teste do Resend continua sem e-mail às clientes', () => {
    const config = {
      RESEND_API_KEY: RESEND_KEY,
      MAIL_FROM: 'Mylla Acessórios <onboarding@resend.dev>',
    };
    expect(createMailer('production', config)).toBeNull();
  });

  it('produção com Resend e remetente do domínio próprio envia às clientes', () => {
    const config = { RESEND_API_KEY: RESEND_KEY, MAIL_FROM: OWN_DOMAIN };
    expect(createMailer('production', config)).toBeInstanceOf(ResendMailer);
  });
});

import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { requireAuth, requireRole } from '../src/middlewares/auth.js';
import { errorHandler } from '../src/middlewares/error-handler.js';
import { DEFAULT_PASSWORD, createUser, prisma, resetDatabase } from './helpers.js';

const validRegister = {
  name: 'Ana Souza',
  email: 'Ana@Exemplo.com',
  password: 'Senha12345',
  phone: '(11) 98765-4321',
};

/** Extrai o cookie de sessão do cabeçalho Set-Cookie. */
function sessionCookie(res: request.Response) {
  const cookies = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
  return cookies.find((c) => c.startsWith('mylla_session='));
}

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('POST /api/auth/register', () => {
  it('cria um cliente, já loga e nunca devolve a senha', async () => {
    const res = await request(app).post('/api/auth/register').send(validRegister);

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      name: 'Ana Souza',
      email: 'ana@exemplo.com', // normalizado para minúsculas
      phone: '11987654321', // só dígitos
      role: 'CUSTOMER',
    });
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);

    const cookie = sessionCookie(res);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);

    const saved = await prisma.user.findUniqueOrThrow({ where: { email: 'ana@exemplo.com' } });
    expect(saved.passwordHash).toMatch(/^\$argon2id\$/);
    expect(saved.passwordHash).not.toContain(validRegister.password);
  });

  it('ignora tentativa de se cadastrar como ADMIN', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validRegister, role: 'ADMIN' });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('CUSTOMER');
  });

  it('recusa dados inválidos e diz qual campo está errado', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'nao-e-email', password: 'curta', phone: '123' });

    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.fields).sort()).toEqual([
      'email',
      'name',
      'password',
      'phone',
    ]);
  });

  it('recusa e-mail já cadastrado, mesmo com maiúsculas diferentes', async () => {
    await createUser({ email: 'ana@exemplo.com' });

    const res = await request(app).post('/api/auth/register').send(validRegister);

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('Este e-mail já está cadastrado');
  });
});

describe('POST /api/auth/login', () => {
  it('loga com e-mail e senha corretos', async () => {
    await createUser({ email: 'ana@exemplo.com' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ANA@exemplo.com', password: DEFAULT_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('ana@exemplo.com');
    expect(sessionCookie(res)).toBeDefined();
  });

  it('dá a MESMA mensagem para senha errada e e-mail inexistente', async () => {
    await createUser({ email: 'ana@exemplo.com' });

    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ana@exemplo.com', password: 'SenhaErrada1' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ninguem@exemplo.com', password: 'SenhaErrada1' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
    expect(sessionCookie(wrongPassword)).toBeUndefined();
  });

  it('não deixa logar uma conta excluída', async () => {
    await createUser({ email: 'ana@exemplo.com', deletedAt: new Date() });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ana@exemplo.com', password: DEFAULT_PASSWORD });

    expect(res.status).toBe(401);
  });

  it('responde 400 para JSON mal formado', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('JSON inválido');
  });
});

describe('GET /api/auth/me e POST /api/auth/logout', () => {
  it('devolve o usuário logado e, depois do logout, recusa', async () => {
    await createUser({ email: 'ana@exemplo.com' });
    const agent = request.agent(app); // o "agent" guarda cookies como um navegador

    await agent
      .post('/api/auth/login')
      .send({ email: 'ana@exemplo.com', password: DEFAULT_PASSWORD });

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('ana@exemplo.com');

    const logout = await agent.post('/api/auth/logout');
    expect(logout.status).toBe(204);

    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('recusa sem cookie e com token adulterado', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);

    const res = await request(app)
      .get('/api/auth/me')
      .set('Cookie', 'mylla_session=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhZG1pbiJ9.assinatura-falsa');
    expect(res.status).toBe(401);
  });

  it('derruba a sessão de uma conta excluída depois do login', async () => {
    const user = await createUser({ email: 'ana@exemplo.com' });
    const agent = request.agent(app);
    await agent
      .post('/api/auth/login')
      .send({ email: 'ana@exemplo.com', password: DEFAULT_PASSWORD });

    await prisma.user.update({ where: { id: user.id }, data: { deletedAt: new Date() } });

    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});

describe('requireRole("ADMIN")', () => {
  // App mínimo só para testar o middleware; as rotas de admin de verdade chegam no passo 5.
  const adminApp = express();
  adminApp.use(cookieParser());
  adminApp.get('/admin-only', requireAuth, requireRole('ADMIN'), (_req, res) => {
    res.json({ ok: true });
  });
  adminApp.use(errorHandler);

  async function loginAs(email: string) {
    // o login de verdade acontece no app principal; o cookie vale para os dois
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email, password: DEFAULT_PASSWORD });
    return sessionCookie(res)!.split(';')[0]!;
  }

  it('bloqueia cliente (403) e libera admin (200)', async () => {
    await createUser({ email: 'cliente@exemplo.com' });
    await createUser({ email: 'admin@exemplo.com', role: 'ADMIN' });

    const asCustomer = await request(adminApp)
      .get('/admin-only')
      .set('Cookie', await loginAs('cliente@exemplo.com'));
    expect(asCustomer.status).toBe(403);

    const asAdmin = await request(adminApp)
      .get('/admin-only')
      .set('Cookie', await loginAs('admin@exemplo.com'));
    expect(asAdmin.status).toBe(200);
  });

  it('bloqueia quem não está logado (401)', async () => {
    expect((await request(adminApp).get('/admin-only')).status).toBe(401);
  });
});

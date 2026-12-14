import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { maskCpf } from '../src/modules/customers/customers.service.js';
import { createUser, loggedAgent, prisma, resetDatabase } from './helpers.js';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

const asAdmin = async () => (await loggedAgent('admin@exemplo.com', 'ADMIN')).agent;

describe('GET /api/admin/customers', () => {
  it('exige login de admin', async () => {
    expect((await request(app).get('/api/admin/customers')).status).toBe(401);

    const { agent } = await loggedAgent('cliente@exemplo.com');
    expect((await agent.get('/api/admin/customers')).status).toBe(403);
  });

  it('lista só clientes ativos, com CPF mascarado e sem dados sensíveis', async () => {
    const agent = await asAdmin();
    const maria = await createUser({ email: 'maria@exemplo.com' });
    await prisma.user.update({ where: { id: maria.id }, data: { cpf: '52998224725' } });
    await prisma.address.create({
      data: {
        userId: maria.id,
        cep: '01310100',
        street: 'Avenida Paulista',
        number: '1000',
        district: 'Bela Vista',
        city: 'São Paulo',
        state: 'SP',
        isDefault: true,
      },
    });
    await createUser({ email: 'excluida@exemplo.com', deletedAt: new Date() });

    const res = await agent.get('/api/admin/customers');

    expect(res.status).toBe(200);
    // O admin logado e a conta excluída não aparecem
    expect(res.body.total).toBe(1);
    const [customer] = res.body.items;
    expect(customer).toMatchObject({
      email: 'maria@exemplo.com',
      cpfMasked: '***.982.247-**',
      city: 'São Paulo - SP',
      addressCount: 1,
    });
    expect(customer).not.toHaveProperty('cpf');
    expect(customer).not.toHaveProperty('passwordHash');
    expect(customer).not.toHaveProperty('birthDate');
    expect(JSON.stringify(res.body)).not.toContain('52998224725');
  });

  it('busca por nome ou e-mail e pagina', async () => {
    const agent = await asAdmin();
    for (let i = 1; i <= 3; i++) await createUser({ email: `cliente${i}@exemplo.com` });
    await prisma.user.create({
      data: { name: 'Joana Prado', email: 'jp@outro.com', passwordHash: 'x' },
    });

    const byName = await agent.get('/api/admin/customers?search=joana');
    expect(byName.body.items.map((c: { email: string }) => c.email)).toEqual(['jp@outro.com']);

    const byEmail = await agent.get('/api/admin/customers?search=CLIENTE2');
    expect(byEmail.body.total).toBe(1);

    const page2 = await agent.get('/api/admin/customers?pageSize=3&page=2');
    expect(page2.body).toMatchObject({ total: 4, page: 2, totalPages: 2 });
    expect(page2.body.items).toHaveLength(1);
  });

  it('ignora filtros inválidos em vez de quebrar', async () => {
    const agent = await asAdmin();
    const res = await agent.get('/api/admin/customers?page=abc&pageSize=9999');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ page: 1, pageSize: 20 });
  });
});

describe('maskCpf', () => {
  it('esconde os 3 primeiros e os 2 últimos dígitos', () => {
    expect(maskCpf('12345678909')).toBe('***.456.789-**');
  });
});

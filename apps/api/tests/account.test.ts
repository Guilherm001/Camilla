import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { DEFAULT_PASSWORD, createUser, loggedAgent, prisma, resetDatabase } from './helpers.js';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

const profile = {
  name: 'Ana Souza',
  phone: '(11) 98765-4321',
  cpf: '529.982.247-25',
  birthDate: '1995-03-20',
};

describe('PATCH /api/me (perfil)', () => {
  it('atualiza os dados e devolve o usuário formatado', async () => {
    const { agent } = await loggedAgent('ana@exemplo.com');

    const res = await agent.patch('/api/me').send(profile);

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      name: 'Ana Souza',
      phone: '11987654321',
      cpf: '52998224725',
      birthDate: '1995-03-20',
    });
  });

  it('não deixa trocar o perfil (role) nem o e-mail por esta rota', async () => {
    const { agent, user } = await loggedAgent('ana@exemplo.com');

    await agent.patch('/api/me').send({ ...profile, role: 'ADMIN', email: 'outro@exemplo.com' });

    const saved = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(saved.role).toBe('CUSTOMER');
    expect(saved.email).toBe('ana@exemplo.com');
  });

  it('permite apagar CPF e data de nascimento (campos opcionais)', async () => {
    const { agent } = await loggedAgent('ana@exemplo.com');
    await agent.patch('/api/me').send(profile);

    const res = await agent.patch('/api/me').send({ ...profile, cpf: '', birthDate: '' });

    expect(res.body.user).toMatchObject({ cpf: null, birthDate: null });
  });

  it('recusa CPF inválido', async () => {
    const { agent } = await loggedAgent('ana@exemplo.com');
    const res = await agent.patch('/api/me').send({ ...profile, cpf: '111.111.111-11' });

    expect(res.status).toBe(400);
    expect(res.body.error.fields.cpf).toEqual(['CPF inválido']);
  });

  it('recusa CPF que já pertence a outra conta', async () => {
    const other = await createUser({ email: 'outra@exemplo.com' });
    await prisma.user.update({ where: { id: other.id }, data: { cpf: '52998224725' } });
    const { agent } = await loggedAgent('ana@exemplo.com');

    const res = await agent.patch('/api/me').send(profile);

    expect(res.status).toBe(409);
    expect(res.body.error.fields.cpf).toBeDefined();
  });

  it('exige login', async () => {
    expect((await request(app).patch('/api/me').send(profile)).status).toBe(401);
  });
});

describe('PATCH /api/me/email', () => {
  it('troca o e-mail com a senha atual correta', async () => {
    const { agent } = await loggedAgent('ana@exemplo.com');

    const res = await agent
      .patch('/api/me/email')
      .send({ email: 'Ana.Nova@Exemplo.com', currentPassword: DEFAULT_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('ana.nova@exemplo.com');
  });

  it('recusa senha atual errada, apontando o campo', async () => {
    const { agent } = await loggedAgent('ana@exemplo.com');

    const res = await agent
      .patch('/api/me/email')
      .send({ email: 'nova@exemplo.com', currentPassword: 'Errada123' });

    expect(res.status).toBe(400);
    expect(res.body.error.fields.currentPassword).toEqual(['Senha atual incorreta']);
  });

  it('recusa e-mail que já é de outra conta', async () => {
    await createUser({ email: 'outra@exemplo.com' });
    const { agent } = await loggedAgent('ana@exemplo.com');

    const res = await agent
      .patch('/api/me/email')
      .send({ email: 'outra@exemplo.com', currentPassword: DEFAULT_PASSWORD });

    expect(res.status).toBe(409);
  });
});

describe('PATCH /api/me/password', () => {
  it('troca a senha, mantém este aparelho logado e derruba os outros', async () => {
    const { agent: phone } = await loggedAgent('ana@exemplo.com');
    // A mesma pessoa logada em outro aparelho
    const laptop = request.agent(app);
    await laptop
      .post('/api/auth/login')
      .send({ email: 'ana@exemplo.com', password: DEFAULT_PASSWORD });

    const res = await phone
      .patch('/api/me/password')
      .send({ currentPassword: DEFAULT_PASSWORD, newPassword: 'NovaSenha2026' });

    expect(res.status).toBe(204);
    expect((await phone.get('/api/auth/me')).status).toBe(200);
    expect((await laptop.get('/api/auth/me')).status).toBe(401);

    // Senha antiga não funciona mais; a nova sim
    const oldLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ana@exemplo.com', password: DEFAULT_PASSWORD });
    const newLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ana@exemplo.com', password: 'NovaSenha2026' });
    expect(oldLogin.status).toBe(401);
    expect(newLogin.status).toBe(200);
  });

  it('recusa nova senha fraca', async () => {
    const { agent } = await loggedAgent('ana@exemplo.com');
    const res = await agent
      .patch('/api/me/password')
      .send({ currentPassword: DEFAULT_PASSWORD, newPassword: 'curta' });

    expect(res.status).toBe(400);
    expect(res.body.error.fields.newPassword).toBeDefined();
  });
});

describe('DELETE /api/me (excluir conta)', () => {
  it('anonimiza os dados, apaga os endereços e encerra a sessão', async () => {
    const { agent, user } = await loggedAgent('ana@exemplo.com');
    await agent.patch('/api/me').send(profile);
    await agent.post('/api/me/addresses').send(validAddress);

    const res = await agent.delete('/api/me').send({ currentPassword: DEFAULT_PASSWORD });

    expect(res.status).toBe(204);
    const saved = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(saved).toMatchObject({
      name: 'Conta excluída',
      phone: null,
      cpf: null,
      birthDate: null,
    });
    expect(saved.email).not.toContain('ana');
    expect(saved.deletedAt).not.toBeNull();
    expect(await prisma.address.count({ where: { userId: user.id } })).toBe(0);

    expect((await agent.get('/api/auth/me')).status).toBe(401);
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ana@exemplo.com', password: DEFAULT_PASSWORD });
    expect(login.status).toBe(401);
  });

  it('o e-mail fica livre para um novo cadastro', async () => {
    const { agent } = await loggedAgent('ana@exemplo.com');
    await agent.delete('/api/me').send({ currentPassword: DEFAULT_PASSWORD });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Ana Souza',
      email: 'ana@exemplo.com',
      password: 'Senha12345',
      phone: '11987654321',
    });
    expect(res.status).toBe(201);
  });

  it('exige a senha atual', async () => {
    const { agent } = await loggedAgent('ana@exemplo.com');
    const res = await agent.delete('/api/me').send({ currentPassword: 'Errada123' });

    expect(res.status).toBe(400);
    expect((await agent.get('/api/auth/me')).status).toBe(200);
  });
});

const validAddress = {
  label: 'Casa',
  cep: '01310-100',
  street: 'Avenida Paulista',
  number: '1000',
  complement: '',
  district: 'Bela Vista',
  city: 'São Paulo',
  state: 'SP',
};

describe('/api/me/addresses', () => {
  it('o primeiro endereço vira o padrão automaticamente', async () => {
    const { agent } = await loggedAgent('ana@exemplo.com');

    const res = await agent.post('/api/me/addresses').send(validAddress);

    expect(res.status).toBe(201);
    expect(res.body.address).toMatchObject({ cep: '01310100', complement: null, isDefault: true });
    expect(res.body.address.userId).toBeUndefined();
  });

  it('marcar outro como padrão desmarca o anterior', async () => {
    const { agent } = await loggedAgent('ana@exemplo.com');
    const first = (await agent.post('/api/me/addresses').send(validAddress)).body.address;
    const second = (
      await agent
        .post('/api/me/addresses')
        .send({ ...validAddress, label: 'Trabalho', isDefault: true })
    ).body.address;

    const { body } = await agent.get('/api/me/addresses');

    expect(body.addresses).toHaveLength(2);
    expect(body.addresses[0]).toMatchObject({ id: second.id, isDefault: true }); // padrão primeiro
    expect(body.addresses[1]).toMatchObject({ id: first.id, isDefault: false });
  });

  it('ao apagar o padrão, outro endereço vira padrão', async () => {
    const { agent } = await loggedAgent('ana@exemplo.com');
    const first = (await agent.post('/api/me/addresses').send(validAddress)).body.address;
    const second = (await agent.post('/api/me/addresses').send(validAddress)).body.address;

    expect((await agent.delete(`/api/me/addresses/${first.id}`)).status).toBe(204);

    const { body } = await agent.get('/api/me/addresses');
    expect(body.addresses).toEqual([expect.objectContaining({ id: second.id, isDefault: true })]);
  });

  it('edita um endereço', async () => {
    const { agent } = await loggedAgent('ana@exemplo.com');
    const created = (await agent.post('/api/me/addresses').send(validAddress)).body.address;

    const res = await agent
      .put(`/api/me/addresses/${created.id}`)
      .send({ ...validAddress, number: '2000', complement: 'Apto 12' });

    expect(res.status).toBe(200);
    expect(res.body.address).toMatchObject({ number: '2000', complement: 'Apto 12' });
  });

  it('recusa dados inválidos', async () => {
    const { agent } = await loggedAgent('ana@exemplo.com');
    const res = await agent
      .post('/api/me/addresses')
      .send({ ...validAddress, cep: '123', state: 'XX', street: '' });

    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.fields).sort()).toEqual(['cep', 'state', 'street']);
  });

  it('limita a 10 endereços', async () => {
    const { agent, user } = await loggedAgent('ana@exemplo.com');
    await prisma.address.createMany({
      data: Array.from({ length: 10 }, () => ({
        ...validAddress,
        cep: '01310100',
        complement: null,
        userId: user.id,
      })),
    });

    const res = await agent.post('/api/me/addresses').send(validAddress);
    expect(res.status).toBe(400);
  });

  it('ninguém vê, edita ou apaga endereço de outra pessoa', async () => {
    const { agent: ana } = await loggedAgent('ana@exemplo.com');
    const { agent: bia } = await loggedAgent('bia@exemplo.com');
    const anaAddress = (await ana.post('/api/me/addresses').send(validAddress)).body.address;

    expect((await bia.get('/api/me/addresses')).body.addresses).toEqual([]);
    expect((await bia.put(`/api/me/addresses/${anaAddress.id}`).send(validAddress)).status).toBe(
      404,
    );
    expect((await bia.delete(`/api/me/addresses/${anaAddress.id}`)).status).toBe(404);

    // continua intacto
    expect((await ana.get('/api/me/addresses')).body.addresses).toHaveLength(1);
  });
});

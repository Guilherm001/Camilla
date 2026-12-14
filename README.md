# Mylla Acessórios

E-commerce de acessórios feito com React, Node.js, TypeScript e PostgreSQL.
Projeto de portfólio construído em etapas.

## Stack

| Camada   | Tecnologias                                                |
| -------- | ---------------------------------------------------------- |
| Front    | React 19, TypeScript, Vite, Tailwind CSS                   |
| Back     | Node.js, Express, TypeScript, Zod                          |
| Banco    | PostgreSQL (Docker) + Prisma                               |
| Monorepo | npm workspaces (`apps/web`, `apps/api`, `packages/shared`) |

## Pré-requisitos

- Node.js 22 ou mais recente
- Docker Desktop (para o PostgreSQL)

## Como rodar

```bash
# 1. Instalar dependências (na raiz do projeto)
npm install

# 2. Criar o arquivo de ambiente da API e trocar o JWT_SECRET
cp apps/api/.env.example apps/api/.env

# 3. Subir o banco (Docker Desktop precisa estar aberto)
npm run db:up

# 4. Criar as tabelas e popular com dados de exemplo
npm run db:migrate
npm run db:seed

# 5. Rodar API e front juntos
npm run dev
```

- Front: http://localhost:5173
- API: http://localhost:3333/api/health

> O PostgreSQL do Docker fica na porta **5433** do seu computador (e não na 5432 padrão),
> para não conflitar com um PostgreSQL instalado diretamente no Windows.

### Usuários de teste (criados pelo seed)

| Perfil  | E-mail                | Senha                                       |
| ------- | --------------------- | ------------------------------------------- |
| Admin   | `admin@mylla.com.br`  | definida em `SEED_ADMIN_PASSWORD` no `.env` |
| Cliente | `cliente@exemplo.com` | `Cliente@12345`                             |

O seed também cria 4 categorias e 12 produtos com variações (cor, tamanho, modelo) e
imagens de exemplo. Pode ser rodado várias vezes sem duplicar dados.

## Scripts úteis (na raiz)

| Comando              | O que faz                                                  |
| -------------------- | ---------------------------------------------------------- |
| `npm run dev`        | Sobe API e front juntos                                    |
| `npm run db:up`      | Sobe o PostgreSQL no Docker                                |
| `npm run db:down`    | Para o PostgreSQL                                          |
| `npm run db:migrate` | Cria/aplica migrations (depois de mudar o `schema.prisma`) |
| `npm run db:seed`    | Popula o banco com dados de exemplo                        |
| `npm run db:reset`   | ⚠️ Apaga o banco, recria do zero e roda o seed             |
| `npm run db:studio`  | Abre o Prisma Studio para ver e editar os dados            |
| `npm test`           | Roda os testes automatizados da API                        |
| `npm run typecheck`  | Verifica os tipos de todos os pacotes                      |
| `npm run lint`       | Roda o ESLint                                              |
| `npm run format`     | Formata o código com Prettier                              |

## Estrutura

```
apps/api         API REST (Express)
apps/web         Front-end (React)
packages/shared  Schemas de validação e tipos usados pelos dois lados
```

## Modelo de dados

O schema fica em [`apps/api/prisma/schema.prisma`](apps/api/prisma/schema.prisma).

- **User** (perfil `CUSTOMER` ou `ADMIN`) tem vários **Address**.
- **Category** tem vários **Product**.
- **Product** guarda nome, descrição e preço; tem várias **ProductImage** e várias
  **ProductVariant** (cor / tamanho / modelo). **O estoque fica na variante.**
  Um produto sem variações tem uma única variante "padrão".
- Preços são guardados em **centavos** (`4990` = R$ 49,90) para evitar erros de arredondamento.

## API

Todas as respostas de erro têm o formato `{ "error": { "message": "...", "fields": { ... } } }`
(`fields` aparece quando a validação falha, com os erros de cada campo).

### Autenticação

| Método | Rota                 | Acesso  | O que faz                          |
| ------ | -------------------- | ------- | ---------------------------------- |
| POST   | `/api/auth/register` | Público | Cadastra um cliente e já faz login |
| POST   | `/api/auth/login`    | Público | Faz login (cliente ou admin)       |
| POST   | `/api/auth/logout`   | Público | Encerra a sessão (apaga o cookie)  |
| GET    | `/api/auth/me`       | Logado  | Devolve os dados do usuário logado |

**Como funciona a sessão:** no login, a API devolve um JWT dentro de um cookie `httpOnly`
(o JavaScript da página não consegue lê-lo, o que protege contra roubo por XSS) com
`SameSite=Lax` (não é enviado em requisições vindas de outros sites, o que protege contra CSRF).
O token guarda só o id do usuário e uma "versão de sessão"; o perfil (`CUSTOMER`/`ADMIN`) e
a versão são conferidos no banco a cada requisição pelos middlewares `requireAuth` e
`requireRole`. Ao trocar a senha ou excluir a conta, a versão muda e **todos os tokens antigos
deixam de valer** (em qualquer aparelho).

**Segurança no login:** senhas com hash argon2id; mensagem de erro igual para e-mail
inexistente e senha errada; no máximo 10 tentativas erradas de login (e 10 cadastros)
a cada 15 minutos por IP.

### Minha conta (todas exigem login)

| Método | Rota                    | O que faz                                                |
| ------ | ----------------------- | -------------------------------------------------------- |
| PATCH  | `/api/me`               | Atualiza nome, celular, CPF e data de nascimento         |
| PATCH  | `/api/me/email`         | Troca o e-mail (pede a senha atual)                      |
| PATCH  | `/api/me/password`      | Troca a senha (pede a atual) e derruba as outras sessões |
| DELETE | `/api/me`               | Exclui a conta (pede a senha atual) — LGPD               |
| GET    | `/api/me/addresses`     | Lista os endereços (o padrão primeiro)                   |
| POST   | `/api/me/addresses`     | Cria um endereço (máx. 10; o primeiro vira padrão)       |
| PUT    | `/api/me/addresses/:id` | Edita um endereço                                        |
| DELETE | `/api/me/addresses/:id` | Apaga um endereço (se era o padrão, outro assume)        |

O id do usuário sempre vem da sessão, nunca do corpo da requisição: ninguém consegue alterar
dados de outra pessoa. Endereço de outra pessoa responde `404`, como se não existisse.

**Exclusão de conta:** os dados pessoais são apagados ou anonimizados (nome vira
"Conta excluída", e-mail aleatório, CPF/celular/nascimento removidos, endereços apagados).
A linha do usuário continua existindo para que pedidos futuros não fiquem sem dono.

## Front-end

| Página                   | Acesso       | O que tem                                      |
| ------------------------ | ------------ | ---------------------------------------------- |
| `/`                      | Público      | Página inicial                                 |
| `/entrar`                | Só deslogado | Login                                          |
| `/cadastro`              | Só deslogado | Cadastro de cliente                            |
| `/minha-conta`           | Logado       | Meus dados (perfil)                            |
| `/minha-conta/enderecos` | Logado       | Endereços, com preenchimento pelo CEP (ViaCEP) |
| `/minha-conta/seguranca` | Logado       | Trocar e-mail e senha, excluir conta           |
| `/admin`                 | Admin        | Painel administrativo                          |
| `/privacidade`           | Público      | Política de privacidade (modelo — revise)      |

- **Rotas protegidas:** `RequireAuth`, `RequireAdmin` e `GuestOnly` (em `src/routes/guards.tsx`)
  redirecionam quem não pode ver a página. Isso é só conforto visual — a proteção real está na API.
- **Sessão:** guardada no cache do TanStack Query (`useSession()`), atualizada no login/logout.
- **Formulários:** React Hook Form validando com os mesmos schemas Zod da API (`@loja/shared`).
- **Visual:** Tailwind com as cores da marca em `src/index.css` (`brand-50` … `brand-900`) e fontes
  servidas pelo próprio site (sem Google Fonts).

## Testes

Os testes ficam em `apps/api/tests` e usam **Vitest** + **Supertest** (que faz requisições
HTTP para a API sem precisar subir o servidor). Eles rodam num banco separado, `loja_test`,
criado automaticamente no mesmo PostgreSQL do Docker — seus dados de desenvolvimento não são tocados.

```bash
npm run db:up   # o banco precisa estar rodando
npm test
```

# Loja de Acessórios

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

# 4. Rodar API e front juntos
npm run dev
```

- Front: http://localhost:5173
- API: http://localhost:3333/api/health

## Scripts úteis (na raiz)

| Comando             | O que faz                             |
| ------------------- | ------------------------------------- |
| `npm run dev`       | Sobe API e front juntos               |
| `npm run db:up`     | Sobe o PostgreSQL no Docker           |
| `npm run db:down`   | Para o PostgreSQL                     |
| `npm run typecheck` | Verifica os tipos de todos os pacotes |
| `npm run lint`      | Roda o ESLint                         |
| `npm run format`    | Formata o código com Prettier         |

## Estrutura

```
apps/api         API REST (Express)
apps/web         Front-end (React)
packages/shared  Schemas de validação e tipos usados pelos dois lados
```

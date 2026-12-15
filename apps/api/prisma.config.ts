import { existsSync } from 'node:fs';
import { defineConfig, env } from 'prisma/config';

// O Prisma 7 não lê o .env sozinho: carregamos aqui (se existir).
// Em produção as variáveis vêm do ambiente do servidor.
if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // As migrações precisam de uma conexão direta com o banco. No Neon, DATABASE_URL é a
    // conexão "pooled" (para a loja) e DIRECT_URL a direta. Sem DIRECT_URL, usa a mesma.
    url: process.env.DIRECT_URL || env('DATABASE_URL'),
  },
});

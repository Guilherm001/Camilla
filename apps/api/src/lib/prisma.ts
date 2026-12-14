import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { env } from '../config/env.js';

// Uma única instância do Prisma para a API inteira.
// O "adapter" é o driver que de fato conversa com o PostgreSQL (pacote `pg`).
const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });

export const prisma = new PrismaClient({ adapter });

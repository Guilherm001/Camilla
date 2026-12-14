import { z } from 'zod';

// Valida as variáveis de ambiente na inicialização.
// Se faltar algo ou estiver errado, a API nem sobe — melhor falhar cedo do que em produção.
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3333),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET deve ter pelo menos 32 caracteres'),
  WEB_ORIGIN: z.string().url(),
  // Pasta onde as fotos enviadas são salvas (relativa a apps/api, ou caminho absoluto)
  UPLOADS_DIR: z.string().default('uploads'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Variáveis de ambiente inválidas:');
  console.error(z.prettifyError(parsed.error));
  process.exit(1);
}

export const env = parsed.data;

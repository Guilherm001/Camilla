import { existsSync } from 'node:fs';

// Os testes usam um banco SEPARADO (loja_test) no mesmo PostgreSQL do Docker,
// porque cada teste apaga as tabelas. Seus dados de desenvolvimento ficam intactos.
if (existsSync('.env')) process.loadEnvFile('.env');

const devUrl = new URL(
  process.env.DATABASE_URL ?? 'postgresql://loja:loja_dev_password@localhost:5433/loja',
);
const testUrl = new URL(devUrl);
testUrl.pathname = '/loja_test';

/** Conexão com o banco "postgres" (existe sempre), usada só para criar o loja_test. */
const adminUrl = new URL(devUrl);
adminUrl.pathname = '/postgres';
adminUrl.search = '';

export const TEST_DATABASE_URL = testUrl.toString();
export const ADMIN_DATABASE_URL = adminUrl.toString();

/** Variáveis de ambiente usadas pela API durante os testes. */
export const testEnv = {
  NODE_ENV: 'test',
  DATABASE_URL: TEST_DATABASE_URL,
  JWT_SECRET: 'segredo-apenas-para-testes-com-mais-de-32-caracteres',
  WEB_ORIGIN: 'http://localhost:5173',
};

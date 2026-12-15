import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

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

/** Fotos enviadas nos testes vão para uma pasta temporária, nunca para apps/api/uploads. */
export const TEST_UPLOADS_DIR = path.join(tmpdir(), 'mylla-test-uploads');

/** Variáveis de ambiente usadas pela API durante os testes. */
export const testEnv = {
  NODE_ENV: 'test',
  DATABASE_URL: TEST_DATABASE_URL,
  JWT_SECRET: 'segredo-apenas-para-testes-com-mais-de-32-caracteres',
  WEB_ORIGIN: 'http://localhost:5173',
  UPLOADS_DIR: TEST_UPLOADS_DIR,
  // Credencial FALSA: nos testes o Mercado Pago é simulado e nunca é chamado de verdade
  MERCADO_PAGO_ACCESS_TOKEN: 'TEST-credencial-falsa-somente-para-testes',
  MERCADO_PAGO_WEBHOOK_SECRET: 'segredo-falso-dos-avisos-para-testes',
  // Melhor Envio DESLIGADO nos testes, mesmo que o .env tenha o token de verdade: os
  // testes que precisam dele ligam com credenciais falsas e simulam a API deles.
  MELHOR_ENVIO_TOKEN: '',
  STORE_CEP: '',
  MELHOR_ENVIO_CONTACT_EMAIL: '',
  // Fotos sempre na pasta temporária, mesmo que o .env tenha um Cloudinary de verdade
  CLOUDINARY_URL: '',
  // Aviso no WhatsApp: nos testes usa a lista em memória, nunca o CallMeBot de verdade
  SELLER_WHATSAPP: '',
  CALLMEBOT_API_KEY: '',
  WEB_DIST_DIR: '',
};

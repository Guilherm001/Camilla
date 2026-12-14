import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import pg from 'pg';
import { ADMIN_DATABASE_URL, TEST_DATABASE_URL, TEST_UPLOADS_DIR } from './test-env.js';

// Roda UMA vez antes de todos os testes: cria o banco loja_test (se não existir)
// e aplica as migrations nele.
export default async function setup() {
  rmSync(TEST_UPLOADS_DIR, { recursive: true, force: true }); // começa com a pasta de fotos vazia

  const client = new pg.Client({ connectionString: ADMIN_DATABASE_URL });
  await client.connect();
  const { rowCount } = await client.query("SELECT 1 FROM pg_database WHERE datname = 'loja_test'");
  if (!rowCount) await client.query('CREATE DATABASE loja_test');
  await client.end();

  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: 'pipe',
  });
}

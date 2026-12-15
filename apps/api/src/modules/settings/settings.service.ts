import { DEFAULT_STORE_SETTINGS, storeSettingsSchema, type StoreSettings } from '@loja/shared';
import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';

type Db = PrismaClient | Prisma.TransactionClient;

const SETTINGS_ID = 1; // a loja tem uma linha só de configurações

/**
 * As configurações atuais da loja. Enquanto o admin não salvou nada, valem as
 * padrão. Lidas a cada uso (é uma consulta pequena): mudou no painel, vale na hora.
 */
export async function getStoreSettings(db: Db = prisma): Promise<StoreSettings> {
  const row = await db.storeSettings.findUnique({ where: { id: SETTINGS_ID } });
  if (!row) return DEFAULT_STORE_SETTINGS;

  // O banco guarda a lista de cidades como JSON: confere o formato antes de usar
  const { id: _id, updatedAt: _updatedAt, ...data } = row;
  const parsed = storeSettingsSchema.safeParse(data);
  if (!parsed.success) {
    console.error('[configurações] formato inválido no banco; usando os valores padrão');
    return DEFAULT_STORE_SETTINGS;
  }
  return parsed.data;
}

/** O admin salva as configurações (todas de uma vez). */
export async function updateStoreSettings(data: StoreSettings): Promise<StoreSettings> {
  await prisma.storeSettings.upsert({
    where: { id: SETTINGS_ID },
    create: { id: SETTINGS_ID, ...data },
    update: data,
  });
  return getStoreSettings();
}

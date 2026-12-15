import type { HomeBanner, HomeBannerData, PublicHomeBanner } from '@loja/shared';
import { badRequest } from '../../lib/errors.js';
import { BANNER_MAX_DIMENSION, processProductImage } from '../../lib/images.js';
import { prisma } from '../../lib/prisma.js';
import { storage } from '../../lib/storage.js';

// Banner de destaque da página inicial: uma linha só no banco (id 1), criada na
// primeira vez que a loja salva. A foto é enviada à parte (como as dos produtos).

const BANNER_ID = 1;

const NEEDS_IMAGE = 'Envie a foto do banner antes de mostrá-lo na loja.';

type BannerRow = NonNullable<Awaited<ReturnType<typeof prisma.homeBanner.findUnique>>>;

function toHomeBanner(row: BannerRow | null): HomeBanner {
  if (!row) {
    return {
      enabled: false,
      imageUrl: null,
      title: '',
      subtitle: '',
      buttonText: '',
      link: '/produtos',
      updatedAt: null,
    };
  }
  const { id: _id, updatedAt, ...banner } = row;
  return { ...banner, updatedAt: updatedAt.toISOString() };
}

export async function getBanner(): Promise<HomeBanner> {
  return toHomeBanner(await prisma.homeBanner.findUnique({ where: { id: BANNER_ID } }));
}

/** O que a loja mostra: só com o banner ligado e com foto. */
export async function getPublicBanner(): Promise<PublicHomeBanner | null> {
  const banner = await getBanner();
  if (!banner.enabled || !banner.imageUrl) return null;
  const { enabled: _enabled, updatedAt: _updatedAt, ...rest } = banner;
  return { ...rest, imageUrl: banner.imageUrl };
}

/** Salva os textos e o liga/desliga (a foto tem rotas próprias). */
export async function updateBanner(data: HomeBannerData): Promise<HomeBanner> {
  if (data.enabled) {
    const current = await getBanner();
    if (!current.imageUrl) throw badRequest(NEEDS_IMAGE, { enabled: [NEEDS_IMAGE] });
  }
  const row = await prisma.homeBanner.upsert({
    where: { id: BANNER_ID },
    create: { id: BANNER_ID, ...data },
    update: data,
  });
  return toHomeBanner(row);
}

/** Troca a foto: confere, reduz, salva a nova e apaga a antiga. */
export async function setBannerImage(file: Express.Multer.File | undefined): Promise<HomeBanner> {
  if (!file) throw badRequest('Escolha uma foto para o banner.');
  const webp = await processProductImage(file.buffer, file.originalname, BANNER_MAX_DIMENSION);
  const url = await storage.save(webp, { folder: 'banner', extension: 'webp' });

  const previous = await getBanner();
  const row = await prisma.homeBanner.upsert({
    where: { id: BANNER_ID },
    create: { id: BANNER_ID, imageUrl: url },
    update: { imageUrl: url },
  });
  if (previous.imageUrl) await removeFile(previous.imageUrl);
  return toHomeBanner(row);
}

/** Tira a foto. Sem foto, o banner também é desligado (não há o que mostrar). */
export async function removeBannerImage(): Promise<HomeBanner> {
  const previous = await getBanner();
  if (!previous.imageUrl) return previous;
  const row = await prisma.homeBanner.update({
    where: { id: BANNER_ID },
    data: { imageUrl: null, enabled: false },
  });
  await removeFile(previous.imageUrl);
  return toHomeBanner(row);
}

/** Apagar o arquivo antigo não pode fazer a troca falhar: só registra o problema. */
async function removeFile(url: string) {
  try {
    await storage.remove(url);
  } catch (error) {
    console.error('Não foi possível apagar a foto antiga do banner:', error);
  }
}

import sharp from 'sharp';
import { badRequest } from './errors.js';

const MAX_DIMENSION = 1200; // px: suficiente para a vitrine, leve no celular
/** Banner da página inicial: ocupa a largura da tela, então pode ser maior. */
export const BANNER_MAX_DIMENSION = 1920;
const ACCEPTED_FORMATS = new Set(['jpeg', 'png', 'webp']);

/**
 * Prepara uma foto enviada pelo admin antes de salvar:
 * 1. Confere que É MESMO uma imagem JPEG/PNG/WebP lendo o conteúdo do arquivo
 *    (a extensão e o tipo informados pelo navegador podem ser falsificados).
 * 2. Gira de acordo com a orientação da câmera do celular.
 * 3. Reduz para no máximo 1200px (ou o tamanho pedido) e converte para WebP (bem mais leve).
 * 4. Remove os metadados (EXIF), que podem conter até a localização GPS de onde
 *    a foto foi tirada — o sharp não copia metadados por padrão.
 */
export async function processProductImage(
  file: Buffer,
  originalName: string,
  maxDimension = MAX_DIMENSION,
) {
  const invalid = () =>
    badRequest(`"${originalName}" não é uma imagem válida. Envie fotos JPG, PNG ou WebP.`);

  // limitInputPixels: recusa imagens gigantes feitas para travar o servidor
  const image = sharp(file, { limitInputPixels: 50_000_000, failOn: 'error' });

  let format: string | undefined;
  try {
    format = (await image.metadata()).format;
  } catch {
    throw invalid();
  }
  if (!format || !ACCEPTED_FORMATS.has(format)) throw invalid();

  try {
    return await image
      .rotate()
      .resize(maxDimension, maxDimension, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw invalid();
  }
}

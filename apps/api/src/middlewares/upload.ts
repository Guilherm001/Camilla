import multer from 'multer';
import { ACCEPTED_IMAGE_TYPES, MAX_IMAGE_SIZE_MB } from '@loja/shared';
import { badRequest } from '../lib/errors.js';

export const MAX_FILES_PER_UPLOAD = 8;

/**
 * Recebe fotos enviadas em "multipart/form-data" no campo `images`.
 * Os arquivos ficam na memória (não no disco) até o sharp conferir e converter.
 * O tipo informado pelo navegador é só um primeiro filtro: a verificação de
 * verdade é feita lendo o conteúdo (lib/images.ts).
 */
export const uploadProductImages = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_SIZE_MB * 1024 * 1024, files: MAX_FILES_PER_UPLOAD },
  fileFilter: (_req, file, callback) => {
    if ((ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.mimetype)) {
      callback(null, true);
    } else {
      callback(badRequest(`"${file.originalname}" não é JPG, PNG ou WebP.`));
    }
  },
}).array('images', MAX_FILES_PER_UPLOAD);

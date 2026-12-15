import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { CloudinaryStorage } from './cloudinary-storage.js';

/**
 * Onde as fotos são guardadas. O resto da API só conhece esta interface,
 * então trocar o disco local por Cloudinary ou S3 no deploy significa escrever
 * outra classe com estes dois métodos — sem mexer nos services.
 */
export interface StorageService {
  /** Salva o arquivo e devolve a URL pública dele. */
  save(file: Buffer, options: { folder: string; extension: string }): Promise<string>;
  /** Apaga o arquivo de uma URL devolvida pelo save (se não existir, ignora). */
  remove(url: string): Promise<void>;
}

const PUBLIC_PREFIX = '/uploads/';

/** Guarda os arquivos numa pasta do servidor (apps/api/uploads), servida em /uploads. */
export class LocalStorage implements StorageService {
  readonly root: string;

  constructor(root: string) {
    this.root = path.resolve(root);
  }

  async save(file: Buffer, { folder, extension }: { folder: string; extension: string }) {
    // Nome aleatório: nunca usamos o nome que veio do usuário (poderia ter "../" etc.)
    const fileName = `${randomUUID()}.${extension}`;
    const dir = path.join(this.root, folder);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, fileName), file);
    return `${PUBLIC_PREFIX}${folder}/${fileName}`;
  }

  async remove(url: string) {
    if (!url.startsWith(PUBLIC_PREFIX)) return;
    const filePath = path.resolve(this.root, url.slice(PUBLIC_PREFIX.length));
    // Proteção: só apaga arquivos que estão DENTRO da pasta de uploads
    if (!filePath.startsWith(this.root + path.sep)) return;
    try {
      await unlink(filePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
}

// Com o Cloudinary configurado (produção), as fotos vão para lá; sem ele, para a pasta local.
export const storage: StorageService = env.CLOUDINARY_URL
  ? new CloudinaryStorage(env.CLOUDINARY_URL)
  : new LocalStorage(env.UPLOADS_DIR);

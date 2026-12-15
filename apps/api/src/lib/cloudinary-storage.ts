import { createHash, randomUUID } from 'node:crypto';
import { AppError } from './errors.js';
import type { StorageService } from './storage.js';

// Fotos no Cloudinary (plano grátis), para hospedagens em que o disco é apagado a cada
// deploy, como o Render grátis. Usa a API REST deles direto, sem biblioteca extra:
// https://cloudinary.com/documentation/image_upload_api_reference

const TIMEOUT_MS = 20_000;
/** Todas as fotos da loja ficam dentro desta pasta no Cloudinary */
const ROOT_FOLDER = 'mylla';
const UPLOAD_FAILED = 'Não foi possível enviar a foto agora. Tente novamente em instantes.';

export type CloudinaryConfig = { cloudName: string; apiKey: string; apiSecret: string };

/** "cloudinary://CHAVE:SEGREDO@NOME" (o formato do painel do Cloudinary) → partes. */
export function parseCloudinaryUrl(value: string): CloudinaryConfig | null {
  const match = /^cloudinary:\/\/([^:@\s]+):([^@\s]+)@([a-z0-9_-]+)$/i.exec(value.trim());
  if (!match) return null;
  return { apiKey: match[1]!, apiSecret: match[2]!, cloudName: match[3]! };
}

/**
 * Assinatura que prova ao Cloudinary que o pedido veio de nós: SHA-1 dos parâmetros
 * em ordem alfabética ("a=1&b=2") seguidos do segredo. O segredo nunca é enviado.
 */
export function signParams(params: Record<string, string>, apiSecret: string) {
  const text = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  return createHash('sha1')
    .update(text + apiSecret)
    .digest('hex');
}

export class CloudinaryStorage implements StorageService {
  private readonly config: CloudinaryConfig;
  /** Começo das URLs das nossas fotos: só essas podem ser apagadas */
  private readonly urlPrefix: string;

  constructor(config: CloudinaryConfig) {
    this.config = config;
    this.urlPrefix = `https://res.cloudinary.com/${config.cloudName}/image/upload/`;
  }

  async save(file: Buffer, { folder, extension }: { folder: string; extension: string }) {
    // Nome aleatório, como no disco local; o Cloudinary acrescenta a extensão na URL
    const params = {
      public_id: `${ROOT_FOLDER}/${folder}/${randomUUID()}`,
      timestamp: String(Math.floor(Date.now() / 1000)),
    };
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(file)], { type: `image/${extension}` }));
    for (const [key, value] of Object.entries(params)) form.append(key, value);
    form.append('api_key', this.config.apiKey);
    form.append('signature', signParams(params, this.config.apiSecret));

    let data: { secure_url?: string };
    try {
      const response = await fetch(this.endpoint('upload'), {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      data = (await response.json()) as typeof data & { error?: { message?: string } };
      if (!response.ok || !data.secure_url) {
        // A mensagem do Cloudinary vai só para o log (pode citar a configuração)
        console.error('[cloudinary] envio recusado:', response.status, JSON.stringify(data));
        throw new AppError(502, UPLOAD_FAILED);
      }
    } catch (error) {
      if (error instanceof AppError) throw error;
      console.error('[cloudinary] sem resposta:', (error as Error).message);
      throw new AppError(502, UPLOAD_FAILED);
    }
    return data.secure_url;
  }

  async remove(url: string) {
    const publicId = this.publicIdFrom(url);
    if (!publicId) return; // foto antiga (disco local) ou de outro lugar: ignora

    const params = { public_id: publicId, timestamp: String(Math.floor(Date.now() / 1000)) };
    const form = new FormData();
    for (const [key, value] of Object.entries(params)) form.append(key, value);
    form.append('api_key', this.config.apiKey);
    form.append('signature', signParams(params, this.config.apiSecret));

    // Apagar é "melhor esforço": se falhar, a foto já saiu do banco e só sobra o arquivo
    // no Cloudinary. Não derruba a ação do admin por isso.
    try {
      const response = await fetch(this.endpoint('destroy'), {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) console.error('[cloudinary] não apagou:', response.status, publicId);
    } catch (error) {
      console.error('[cloudinary] não apagou:', (error as Error).message, publicId);
    }
  }

  /**
   * ".../image/upload/v1712345678/mylla/products/abc.webp" → "mylla/products/abc".
   * Só aceita URLs da nossa conta e da nossa pasta.
   */
  publicIdFrom(url: string) {
    if (!url.startsWith(this.urlPrefix)) return null;
    const match = /^(?:v\d+\/)?(.+)\.[a-z0-9]+$/i.exec(url.slice(this.urlPrefix.length));
    const publicId = match?.[1];
    if (!publicId?.startsWith(`${ROOT_FOLDER}/`) || publicId.includes('..')) return null;
    return publicId;
  }

  private endpoint(action: 'upload' | 'destroy') {
    return `https://api.cloudinary.com/v1_1/${this.config.cloudName}/image/${action}`;
  }
}

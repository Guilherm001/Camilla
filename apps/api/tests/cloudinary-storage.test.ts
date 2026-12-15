import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CloudinaryStorage,
  parseCloudinaryUrl,
  signParams,
} from '../src/lib/cloudinary-storage.js';
import { AppError } from '../src/lib/errors.js';

// Credenciais FALSAS: o Cloudinary é simulado e nunca é chamado de verdade
const config = { cloudName: 'mylla-teste', apiKey: '123456', apiSecret: 'segredo-falso' };
const BASE = 'https://res.cloudinary.com/mylla-teste/image/upload/';

afterEach(() => vi.restoreAllMocks());

/** Simula a API do Cloudinary e guarda o que foi enviado. */
function mockCloudinary(response: { status?: number; body?: unknown } | Error) {
  const calls: { url: string; form: FormData }[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    calls.push({ url: String(input), form: init?.body as FormData });
    if (response instanceof Error) throw response;
    return new Response(JSON.stringify(response.body ?? {}), { status: response.status ?? 200 });
  });
  return calls;
}

describe('configuração do Cloudinary', () => {
  it('lê o formato do painel (cloudinary://CHAVE:SEGREDO@NOME)', () => {
    expect(parseCloudinaryUrl('cloudinary://123456:abc-DEF_9@mylla-teste')).toEqual({
      apiKey: '123456',
      apiSecret: 'abc-DEF_9',
      cloudName: 'mylla-teste',
    });
    expect(parseCloudinaryUrl('https://cloudinary.com')).toBeNull();
    expect(parseCloudinaryUrl('cloudinary://sem-segredo@mylla')).toBeNull();
  });

  it('assina os parâmetros em ordem alfabética + segredo (SHA-1)', () => {
    const expected = createHash('sha1')
      .update('public_id=mylla/a&timestamp=100segredo-falso')
      .digest('hex');
    expect(signParams({ timestamp: '100', public_id: 'mylla/a' }, 'segredo-falso')).toBe(expected);
  });
});

describe('fotos no Cloudinary', () => {
  it('envia a foto assinada, sem mandar o segredo, e devolve a URL https', async () => {
    const url = `${BASE}v1712/mylla/products/abc.webp`;
    const calls = mockCloudinary({ body: { secure_url: url } });

    const saved = await new CloudinaryStorage(config).save(Buffer.from('foto'), {
      folder: 'products',
      extension: 'webp',
    });

    expect(saved).toBe(url);
    expect(calls[0]!.url).toBe('https://api.cloudinary.com/v1_1/mylla-teste/image/upload');
    const form = calls[0]!.form;
    expect(form.get('public_id')).toMatch(/^mylla\/products\/[0-9a-f-]{36}$/);
    expect(form.get('api_key')).toBe('123456');
    expect(form.get('signature')).toBe(
      signParams(
        { public_id: String(form.get('public_id')), timestamp: String(form.get('timestamp')) },
        'segredo-falso',
      ),
    );
    expect([...form.values()].some((v) => v === 'segredo-falso')).toBe(false);
  });

  it('Cloudinary recusou ou está fora do ar: erro 502 com mensagem amigável', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const storage = new CloudinaryStorage(config);
    const save = () => storage.save(Buffer.from('foto'), { folder: 'products', extension: 'webp' });

    mockCloudinary({ status: 401, body: { error: { message: 'Invalid Signature' } } });
    await expect(save()).rejects.toMatchObject({ status: 502 });

    vi.mocked(fetch).mockRestore();
    mockCloudinary(new Error('timeout'));
    const error = await save().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).message).toMatch(/Tente novamente/);
  });

  it('apaga só fotos da nossa conta e da nossa pasta', async () => {
    const calls = mockCloudinary({ body: { result: 'ok' } });
    const storage = new CloudinaryStorage(config);

    await storage.remove(`${BASE}v1712/mylla/products/abc.webp`);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toMatch(/\/image\/destroy$/);
    expect(calls[0]!.form.get('public_id')).toBe('mylla/products/abc');

    // Foto antiga do disco local, de outra conta ou de fora da pasta: não chama o Cloudinary
    await storage.remove('/uploads/products/abc.webp');
    await storage.remove(
      'https://res.cloudinary.com/outra-conta/image/upload/mylla/products/a.webp',
    );
    await storage.remove(`${BASE}v1/outra-pasta/a.webp`);
    await storage.remove(`${BASE}mylla/../segredo/a.webp`);
    expect(calls).toHaveLength(1);
  });

  it('falha ao apagar não derruba a ação do admin', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockCloudinary(new Error('sem internet'));
    await expect(
      new CloudinaryStorage(config).remove(`${BASE}mylla/products/abc.webp`),
    ).resolves.toBeUndefined();
  });
});

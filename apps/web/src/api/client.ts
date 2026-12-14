import type { ApiError } from '@loja/shared';

/** Erro devolvido pela nossa API, já no formato que as telas sabem mostrar. */
export class ApiRequestError extends Error {
  readonly status: number;
  readonly fields?: Record<string, string[]>;

  constructor(status: number, message: string, fields?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.fields = fields;
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
};

/**
 * Faz uma requisição para a nossa API (/api/...).
 * - Envia e recebe JSON. Se o body for um FormData (envio de arquivos), ele vai como está.
 * - O cookie de sessão vai junto automaticamente (mesma origem, graças ao proxy do Vite).
 * - Se a resposta for de erro, lança um ApiRequestError com a mensagem da API.
 */
export async function api<T>(path: string, { method = 'GET', body }: RequestOptions = {}) {
  const isJson = body !== undefined && !(body instanceof FormData);
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      // Com FormData o navegador monta sozinho o Content-Type (multipart + boundary)
      headers: isJson ? { 'Content-Type': 'application/json' } : undefined,
      body: isJson ? JSON.stringify(body) : (body as FormData | undefined),
    });
  } catch {
    throw new ApiRequestError(0, 'Não foi possível conectar. Verifique sua internet.');
  }

  if (response.status === 204) return undefined as T;

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const error = (data as ApiError | null)?.error;
    throw new ApiRequestError(
      response.status,
      error?.message ?? 'Algo deu errado. Tente novamente.',
      error?.fields,
    );
  }

  return data as T;
}

/** { search: 'anel', page: 2, category: undefined } -> "?search=anel&page=2" */
export function toQueryString(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

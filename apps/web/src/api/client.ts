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
 * - Envia e recebe JSON.
 * - O cookie de sessão vai junto automaticamente (mesma origem, graças ao proxy do Vite).
 * - Se a resposta for de erro, lança um ApiRequestError com a mensagem da API.
 */
export async function api<T>(path: string, { method = 'GET', body }: RequestOptions = {}) {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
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

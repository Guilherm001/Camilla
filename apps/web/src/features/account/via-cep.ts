import { z } from 'zod';
import { BRAZIL_STATES } from '@loja/shared';

// ViaCEP: serviço público e gratuito que devolve o endereço de um CEP.
// A resposta vem de FORA do nosso sistema, então validamos o formato antes de usar.
const viaCepResponse = z.object({
  logradouro: z.string(),
  bairro: z.string(),
  localidade: z.string(),
  uf: z.enum(BRAZIL_STATES),
});

export type CepResult =
  | { status: 'found'; street: string; district: string; city: string; state: string }
  | { status: 'not-found' }
  | { status: 'error' };

export async function lookupCep(cep: string, signal?: AbortSignal): Promise<CepResult> {
  try {
    const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal });
    if (!response.ok) return { status: response.status === 400 ? 'not-found' : 'error' };

    const data: unknown = await response.json();
    // CEP inexistente: o ViaCEP responde { "erro": "true" } (ou true)
    if (typeof data === 'object' && data !== null && 'erro' in data) return { status: 'not-found' };

    const parsed = viaCepResponse.safeParse(data);
    if (!parsed.success) return { status: 'error' };

    const { logradouro, bairro, localidade, uf } = parsed.data;
    return { status: 'found', street: logradouro, district: bairro, city: localidade, state: uf };
  } catch {
    return { status: 'error' }; // sem internet, ViaCEP fora do ar ou requisição cancelada
  }
}

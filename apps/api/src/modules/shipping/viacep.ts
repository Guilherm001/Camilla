// Descobre a cidade de um CEP pelo ViaCEP (serviço público e gratuito, o mesmo que
// o cadastro de endereço do site usa). Só é usado para saber se o motoboy atende.

const TIMEOUT_MS = 5_000;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // CEP não muda de cidade: guarda por um dia
const CACHE_MAX = 2_000;
const cache = new Map<string, { at: number; location: CepLocation | null }>();

export type CepLocation = { city: string; state: string };

/** Esvazia a memória dos CEPs (usado nos testes). */
export function clearCepCache() {
  cache.clear();
}

/**
 * Cidade e estado do CEP, ou null se o CEP não existe ou o ViaCEP não respondeu.
 * Nunca derruba a cotação: sem a cidade, o motoboy só não aparece.
 */
export async function lookupCep(cep: string): Promise<CepLocation | null> {
  const hit = cache.get(cep);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.location;

  let location: CepLocation | null;
  try {
    const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
    const data = (await response.json()) as { localidade?: string; uf?: string; erro?: unknown };
    location =
      !data.erro && data.localidade && data.uf ? { city: data.localidade, state: data.uf } : null;
  } catch (error) {
    console.warn('[viacep] sem resposta:', (error as Error).message);
    return null; // falha de rede não fica guardada: tenta de novo na próxima
  }

  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  cache.set(cep, { at: Date.now(), location });
  return location;
}

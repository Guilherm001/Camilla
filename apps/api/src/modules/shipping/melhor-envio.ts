import { env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';
import type { CarrierQuote } from './shipping.rules.js';

// Tudo o que conversa com o Melhor Envio fica neste arquivo.
// Referência: https://docs.melhorenvio.com.br/reference/calculo-de-fretes-por-produtos

const TIMEOUT_MS = 10_000;
/** Serviços cotados: 1 = Correios PAC, 2 = Correios SEDEX */
export const MELHOR_ENVIO_SERVICES = '1,2';

export const SHIPPING_UNAVAILABLE =
  'Não foi possível calcular o frete agora. Tente novamente em instantes.';

export const melhorEnvioUrl = () =>
  env.MELHOR_ENVIO_ENV === 'production'
    ? 'https://melhorenvio.com.br'
    : 'https://sandbox.melhorenvio.com.br';

export type PackageInput = {
  fromCep: string;
  toCep: string;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  weightGrams: number;
  /** Valor declarado (seguro), em centavos */
  insuranceCents: number;
};

/** Os campos da resposta do Melhor Envio que usamos. */
type MelhorEnvioService = {
  id: number;
  name: string;
  price?: string;
  custom_price?: string;
  delivery_range?: { min: number; max: number };
  custom_delivery_range?: { min: number; max: number };
  company?: { name?: string };
  /** Aparece quando o serviço não atende este CEP ou pacote */
  error?: string;
};

/** O corpo da cotação: a encomenda inteira como um único pacote (a caixa da loja). */
export function buildCalculateBody(input: PackageInput) {
  return {
    from: { postal_code: input.fromCep },
    to: { postal_code: input.toCep },
    products: [
      {
        id: 'encomenda',
        width: input.widthCm,
        height: input.heightCm,
        length: input.lengthCm,
        weight: input.weightGrams / 1000, // a API usa quilos
        insurance_value: Math.round(input.insuranceCents) / 100, // e reais
        quantity: 1,
      },
    ],
    options: { receipt: false, own_hand: false },
    services: MELHOR_ENVIO_SERVICES,
  };
}

const toCents = (value: string | undefined) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.round(number * 100) : null;
};

/** Converte a resposta do Melhor Envio; serviços com erro ou sem preço ficam de fora. */
export function parseCalculateResponse(data: unknown): CarrierQuote[] {
  if (!Array.isArray(data)) return [];
  return (data as MelhorEnvioService[]).flatMap((service) => {
    // custom_*: já com as regras/descontos configurados na conta (recomendação da documentação)
    const priceCents = toCents(service.custom_price ?? service.price);
    if (service.error || priceCents === null) return [];
    const range = service.custom_delivery_range ?? service.delivery_range;
    return [
      {
        serviceId: service.id,
        name: service.name,
        carrier: service.company?.name ?? 'Correios',
        priceCents,
        days: range && Number.isInteger(range.min) && Number.isInteger(range.max) ? range : null,
      },
    ];
  });
}

/** Pede ao Melhor Envio os preços e prazos para entregar esta encomenda. */
export async function calculate(input: PackageInput): Promise<CarrierQuote[]> {
  const token = env.MELHOR_ENVIO_TOKEN;
  if (!token) throw new AppError(503, SHIPPING_UNAVAILABLE);

  let response: Response;
  try {
    response = await fetch(`${melhorEnvioUrl()}/api/v2/me/shipment/calculate`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        // Exigido pelo Melhor Envio: nome da aplicação e e-mail de contato técnico
        'User-Agent': `Mylla Acessorios (${env.MELHOR_ENVIO_CONTACT_EMAIL})`,
      },
      body: JSON.stringify(buildCalculateBody(input)),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    console.error('[melhor-envio] sem resposta:', (error as Error).message);
    throw new AppError(502, SHIPPING_UNAVAILABLE);
  }

  if (!response.ok) {
    // O corpo do erro ajuda a investigar; o token nunca é registrado
    const detail = await response.text().catch(() => '');
    console.error(`[melhor-envio] cotação -> ${response.status}`, detail.slice(0, 500));
    throw new AppError(502, SHIPPING_UNAVAILABLE);
  }
  return parseCalculateResponse(await response.json().catch(() => null));
}

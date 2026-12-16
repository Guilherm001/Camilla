import { randomUUID } from 'node:crypto';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';

// Tudo o que conversa com o Mercado Pago fica neste arquivo. O resto da API não
// conhece a API deles: se algo mudar lá, o ajuste é feito só aqui.
// Referência: https://www.mercadopago.com.br/developers/pt/docs/checkout-pro

const API_URL = 'https://api.mercadopago.com';
const TIMEOUT_MS = 10_000;

export const PAYMENT_NOT_CONFIGURED = 'O pagamento online ainda não está disponível nesta loja.';
const PROVIDER_UNAVAILABLE =
  'Não foi possível falar com o Mercado Pago agora. Tente novamente em instantes.';

/** Os valores que mandamos ao Mercado Pago (em reais, como a API deles espera). */
export type PreferenceInput = {
  /** Nosso id do pedido: volta para nós no aviso de pagamento */
  externalReference: string;
  items: {
    id: string;
    title: string;
    quantity: number;
    unitPriceCents: number;
    pictureUrl?: string;
  }[];
  shippingCents: number;
  payer: { name: string; email: string; cpf: string | null };
  /** Até quando o link vale (o prazo do pedido) */
  expiresAt: Date;
  /** Para onde a cliente volta depois de pagar (omitido em localhost: o Mercado Pago não aceita) */
  returnUrl?: string;
  /** Onde o Mercado Pago avisa que o pagamento mudou (precisa ser https público) */
  notificationUrl?: string;
  metadata?: Record<string, string | number>;
};

export type Preference = { id: string; url: string };

/** Credencial de teste? (as de teste começam com "TEST-") */
const isTestCredential = (token: string) => token.startsWith('TEST-');

/** Centavos -> reais com duas casas (4990 -> 49.9). */
const toReais = (cents: number) => Math.round(cents) / 100;

/** Monta o corpo da "preferência" (o link de pagamento do Checkout Pro). */
export function buildPreferenceBody(input: PreferenceInput) {
  return {
    external_reference: input.externalReference,
    items: input.items.map((item) => ({
      id: item.id,
      title: item.title,
      quantity: item.quantity,
      unit_price: toReais(item.unitPriceCents),
      currency_id: 'BRL',
      ...(item.pictureUrl && { picture_url: item.pictureUrl }),
    })),
    // O frete entra no total cobrado
    shipments: { mode: 'not_specified', cost: toReais(input.shippingCents) },
    payer: {
      name: input.payer.name,
      email: input.payer.email,
      // Sem CPF no pedido, o próprio Mercado Pago pede na hora, se precisar
      ...(input.payer.cpf && { identification: { type: 'CPF', number: input.payer.cpf } }),
    },
    // Só Pix e cartão: boleto leva dias para compensar, mais do que o prazo do pedido
    payment_methods: {
      excluded_payment_types: [{ id: 'ticket' }, { id: 'atm' }],
      installments: 12,
    },
    // O link e o código Pix deixam de valer quando o prazo do pedido termina
    expires: true,
    expiration_date_to: input.expiresAt.toISOString(),
    date_of_expiration: input.expiresAt.toISOString(),
    statement_descriptor: 'MYLLA ACESSORIOS', // nome que aparece na fatura do cartão
    ...(input.returnUrl && {
      back_urls: { success: input.returnUrl, pending: input.returnUrl, failure: input.returnUrl },
      auto_return: 'approved', // com pagamento aprovado, volta para a loja sozinho
    }),
    ...(input.notificationUrl && { notification_url: input.notificationUrl }),
    ...(input.metadata && { metadata: input.metadata }),
  };
}

/** Faz uma chamada à API do Mercado Pago com a nossa credencial. */
async function request<T>(path: string, init: { method: 'GET' | 'POST' | 'PUT'; body?: unknown }) {
  const token = env.MERCADO_PAGO_ACCESS_TOKEN;
  if (!token) throw new AppError(503, PAYMENT_NOT_CONFIGURED);

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        // Se a mesma criação for repetida (rede instável), o Mercado Pago não duplica
        ...(init.method === 'POST' && { 'X-Idempotency-Key': randomUUID() }),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    console.error('[mercado-pago] sem resposta:', (error as Error).message);
    throw new AppError(502, PROVIDER_UNAVAILABLE);
  }

  if (!response.ok) {
    // O corpo do erro ajuda a investigar; a credencial nunca é registrada
    const detail = await response.text().catch(() => '');
    console.error(
      `[mercado-pago] ${init.method} ${path} -> ${response.status}`,
      detail.slice(0, 500),
    );
    throw new AppError(502, PROVIDER_UNAVAILABLE);
  }
  return (await response.json()) as T;
}

/** Cria o link de pagamento (Checkout Pro) e devolve o endereço para onde a cliente vai. */
export async function createPreference(input: PreferenceInput): Promise<Preference> {
  const data = await request<{ id: string; init_point?: string; sandbox_init_point?: string }>(
    '/checkout/preferences',
    { method: 'POST', body: buildPreferenceBody(input) },
  );

  // Com credencial de teste, o Mercado Pago indica o endereço do ambiente de testes
  const url =
    isTestCredential(env.MERCADO_PAGO_ACCESS_TOKEN ?? '') && data.sandbox_init_point
      ? data.sandbox_init_point
      : data.init_point;
  if (!data.id || !url) {
    console.error('[mercado-pago] resposta sem id ou link de pagamento');
    throw new AppError(502, PROVIDER_UNAVAILABLE);
  }
  return { id: data.id, url };
}

/** Os campos do pagamento do Mercado Pago que usamos. */
export type MercadoPagoPayment = {
  id: number | string;
  status: string; // pending, approved, authorized, in_process, in_mediation, rejected, cancelled, refunded, charged_back
  status_detail?: string | null;
  payment_method_id?: string | null; // "pix", "visa", "master"...
  payment_type_id?: string | null; // "bank_transfer" (Pix), "credit_card", "debit_card"...
  transaction_amount: number | string; // em reais
  currency_id?: string | null;
  date_approved?: string | null;
  external_reference?: string | null; // o id do nosso pedido
};

/**
 * Busca um pagamento direto no Mercado Pago. É SEMPRE daqui que tiramos a situação
 * do pagamento: o conteúdo do aviso (webhook) serve só para saber QUAL pagamento consultar.
 */
export function getPayment(paymentId: string) {
  return request<MercadoPagoPayment>(`/v1/payments/${encodeURIComponent(paymentId)}`, {
    method: 'GET',
  });
}

/**
 * Faz o link de pagamento vencer agora (usado quando a cliente cancela o pedido).
 * "Melhor esforço": se falhar ou se o pagamento online estiver desligado, só registra.
 * Se alguém pagar mesmo assim, o aviso de pagamento marca o caso para o admin revisar.
 */
export async function expirePreference(preferenceId: string) {
  if (!env.MERCADO_PAGO_ACCESS_TOKEN) return;
  try {
    await request(`/checkout/preferences/${encodeURIComponent(preferenceId)}`, {
      method: 'PUT',
      body: { expires: true, expiration_date_to: new Date().toISOString() },
    });
  } catch {
    console.warn(`[mercado-pago] não foi possível vencer o link ${preferenceId}`);
  }
}

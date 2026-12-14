import { createHmac, timingSafeEqual } from 'node:crypto';

// Confere se um aviso (webhook) veio mesmo do Mercado Pago.
//
// O Mercado Pago manda o cabeçalho  x-signature: ts=1704908010,v1=<hash>
// O <hash> é um HMAC-SHA256 (em hexadecimal), feito com a NOSSA assinatura secreta,
// deste texto:  id:<data.id>;request-id:<x-request-id>;ts:<ts>;
// Partes sem valor (data.id ou x-request-id) ficam de fora.
// Regra igual à do SDK oficial (github.com/mercadopago/sdk-nodejs, src/utils/webhook).
//
// Sem a assinatura secreta, ninguém consegue gerar um hash válido: assim, alguém
// fingindo ser o Mercado Pago é recusado.

type SignatureInput = {
  signatureHeader: string | undefined;
  requestId: string | undefined;
  dataId: string | undefined;
  secret: string;
};

/** "ts=1704908010,v1=abc" -> { ts: '1704908010', v1: 'abc' } */
function parseSignatureHeader(header: string) {
  const values: Record<string, string> = {};
  for (const part of header.split(',')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim().toLowerCase();
    const value = part.slice(index + 1).trim();
    if (key && value) values[key] = value;
  }
  return { ts: values.ts, v1: values.v1 };
}

/** Monta o texto assinado: "id:123;request-id:abc;ts:1704908010;" */
export function buildManifest(
  dataId: string | undefined,
  requestId: string | undefined,
  ts: string,
) {
  const parts: string[] = [];
  if (dataId?.trim()) parts.push(`id:${dataId.trim()}`);
  if (requestId?.trim()) parts.push(`request-id:${requestId.trim()}`);
  parts.push(`ts:${ts}`);
  return `${parts.join(';')};`;
}

export function signManifest(manifest: string, secret: string) {
  return createHmac('sha256', secret).update(manifest).digest('hex');
}

/** true se a assinatura confere. Qualquer coisa faltando ou estranha = false. */
export function isValidSignature({ signatureHeader, requestId, dataId, secret }: SignatureInput) {
  if (!signatureHeader) return false;
  const { ts, v1 } = parseSignatureHeader(signatureHeader);
  if (!ts || !/^\d+$/.test(ts) || !v1) return false;

  const expected = Buffer.from(signManifest(buildManifest(dataId, requestId, ts), secret));
  const received = Buffer.from(v1);
  // Comparação em tempo constante: não dá pistas de "quantos caracteres acertou"
  return expected.length === received.length && timingSafeEqual(expected, received);
}

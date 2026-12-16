import { env } from '../config/env.js';
import { ResendMailer, type Mailer } from './mailer.js';

// Avisos para a VENDEDORA (pedido novo, pagamento aprovado) no WhatsApp e no e-mail dela.
// Mesmo jeito do mailer: o resto da API só chama notifySeller(texto), e o aviso sai
// pelos dois caminhos — se um falhar, o outro chega (o e-mail é a reserva).
//
// - Produção: CallMeBot (gratuito para uso pessoal). A vendedora ativa uma vez no
//   WhatsApp dela e recebe uma chave (CALLMEBOT_API_KEY). Só manda para o número dela.
// - Desenvolvimento: a mensagem aparece no terminal da API.
// - Testes: as mensagens ficam numa lista para conferir.
//
// Um aviso que falha NUNCA atrapalha a compra: o erro só vai para o log.

export interface SellerNotifier {
  send(text: string): Promise<void>;
}

const TIMEOUT_MS = 10_000;

export class CallMeBotNotifier implements SellerNotifier {
  constructor(
    private readonly phone: string,
    private readonly apiKey: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async send(text: string) {
    const url = new URL('https://api.callmebot.com/whatsapp.php');
    url.searchParams.set('phone', this.phone);
    url.searchParams.set('text', text);
    url.searchParams.set('apikey', this.apiKey);
    const res = await this.fetchFn(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const body = await res.text().catch(() => '');
    // Eles às vezes respondem 200 com a mensagem de erro no corpo
    if (!res.ok || /error|invalid|not activated/i.test(body)) {
      throw new Error(
        `CallMeBot respondeu ${res.status}: ${body
          .replace(/<[^>]+>/g, ' ')
          .trim()
          .slice(0, 200)}`,
      );
    }
  }
}

export class ConsoleNotifier implements SellerNotifier {
  async send(text: string) {
    console.info(
      [
        '',
        '💬 Aviso para a vendedora (não enviado: desenvolvimento)',
        ...text.split('\n').map((l) => `   ${l}`),
        '',
      ].join('\n'),
    );
  }
}

export class MemoryNotifier implements SellerNotifier {
  sent: string[] = [];
  async send(text: string) {
    this.sent.push(text);
  }
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Texto do WhatsApp (*negrito*, links soltos) -> HTML simples de e-mail */
export function whatsappToHtml(text: string) {
  const body = escapeHtml(text)
    .replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>')
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#c04566">$1</a>')
    .replace(/\n/g, '<br>');
  return `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1c1917">${body}</div>`;
}

/** O mesmo aviso, por e-mail. O assunto é a primeira linha (sem os asteriscos). */
export class EmailNotifier implements SellerNotifier {
  constructor(
    private readonly mailer: Mailer,
    private readonly to: string,
  ) {}

  async send(text: string) {
    const plain = text.replace(/\*([^*\n]+)\*/g, '$1');
    await this.mailer.send({
      to: this.to,
      subject: `${plain.split('\n')[0]} · Mylla Acessórios`,
      text: plain,
      html: whatsappToHtml(text),
    });
  }
}

export function createSellerEmail(
  config: { nodeEnv: string; to?: string; apiKey?: string; from: string } = {
    nodeEnv: env.NODE_ENV,
    to: env.SELLER_EMAIL,
    apiKey: env.RESEND_API_KEY,
    from: env.MAIL_FROM,
  },
): SellerNotifier | null {
  if (config.nodeEnv === 'test') return new MemoryNotifier();
  if (config.to && config.apiKey) {
    return new EmailNotifier(new ResendMailer(config.apiKey, config.from), config.to);
  }
  // Desenvolvimento sem chave: o aviso já aparece no terminal pelo WhatsApp simulado
  return null;
}

export function createSellerNotifier(
  config: { nodeEnv: string; phone?: string; apiKey?: string } = {
    nodeEnv: env.NODE_ENV,
    phone: env.SELLER_WHATSAPP,
    apiKey: env.CALLMEBOT_API_KEY,
  },
): SellerNotifier | null {
  if (config.nodeEnv === 'test') return new MemoryNotifier();
  if (config.phone && config.apiKey) return new CallMeBotNotifier(config.phone, config.apiKey);
  if (config.nodeEnv === 'development') return new ConsoleNotifier();
  return null;
}

/** Os avisos em uso (null = desligado). Num objeto para os testes poderem trocar. */
export const seller: { notifier: SellerNotifier | null; email: SellerNotifier | null } = {
  notifier: createSellerNotifier(),
  email: createSellerEmail(),
};

/** Manda o aviso sem esperar (a compra não fica esperando o WhatsApp). */
export function notifySeller(text: string) {
  const channels = [
    ['no WhatsApp', seller.notifier],
    ['por e-mail', seller.email],
  ] as const;
  for (const [where, notifier] of channels) {
    notifier?.send(text).catch((error: unknown) => {
      console.error(
        `[aviso] não foi possível avisar a vendedora ${where}:`,
        error instanceof Error ? error.message : error,
      );
    });
  }
}

import { env } from '../config/env.js';

// Avisos para a VENDEDORA (pedido novo, pagamento aprovado) no WhatsApp dela.
// Mesmo jeito do mailer: o resto da API só chama notifySeller(texto).
//
// - Produção: CallMeBot (gratuito para uso pessoal). A vendedora ativa uma vez no
//   WhatsApp dela e recebe uma chave (CALLMEBOT_API_KEY). Só manda para o número dela.
// - Desenvolvimento: a mensagem aparece no terminal da API.
// - Testes: as mensagens ficam numa lista para conferir.
//
// Um aviso que falha NUNCA atrapalha a compra: o erro só vai para o log.
// (Próximo passo: e-mail como reserva, quando o WhatsApp falhar.)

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

/** O aviso em uso (null = desligado). Num objeto para os testes poderem trocar. */
export const seller: { notifier: SellerNotifier | null } = { notifier: createSellerNotifier() };

/** Manda o aviso sem esperar (a compra não fica esperando o WhatsApp). */
export function notifySeller(text: string) {
  const notifier = seller.notifier;
  if (!notifier) return;
  notifier.send(text).catch((error: unknown) => {
    console.error(
      '[aviso] não foi possível avisar a vendedora no WhatsApp:',
      error instanceof Error ? error.message : error,
    );
  });
}

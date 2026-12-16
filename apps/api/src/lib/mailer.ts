import { env } from '../config/env.js';

// Envio de e-mails atrás de uma interface simples (igual ao StorageService das fotos):
// o resto da API só chama mailer.send(), sem saber quem entrega de verdade.
//
// - Desenvolvimento: o e-mail NÃO é enviado; aparece no terminal da API.
// - Testes: os e-mails ficam numa lista (outbox) para os testes conferirem.
// - Produção: ainda sem serviço de e-mail. Enquanto for assim, o que depende de e-mail
//   (ex.: "Esqueci minha senha") fica desligado e escondido no site.

export type MailMessage = {
  to: string;
  subject: string;
  /** Versão em texto puro (programas de e-mail simples e leitores de tela) */
  text: string;
  html: string;
};

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

/** Desenvolvimento: mostra o e-mail no terminal, com os links clicáveis. */
export class ConsoleMailer implements Mailer {
  async send(message: MailMessage) {
    console.info(
      [
        '',
        '📧 E-mail (não enviado: modo de desenvolvimento)',
        `   Para: ${message.to}`,
        `   Assunto: ${message.subject}`,
        '',
        ...message.text.split('\n').map((line) => `   ${line}`),
        '',
      ].join('\n'),
    );
  }
}

/** Testes: guarda os e-mails em memória. */
export class MemoryMailer implements Mailer {
  outbox: MailMessage[] = [];

  async send(message: MailMessage) {
    this.outbox.push(message);
  }
}

/**
 * Produção: Resend (resend.com, grátis até 100 e-mails por dia). Sem domínio próprio, o
 * Resend só entrega para o e-mail dono da conta — serve para os avisos da vendedora,
 * mas não para e-mails às clientes. Com o domínio verificado lá e o MAIL_FROM nele,
 * o carteiro geral liga e as clientes passam a receber (ex.: "Esqueci minha senha").
 */
export class ResendMailer implements Mailer {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async send(message: MailMessage) {
    const res = await this.fetchFn('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: this.from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Resend respondeu ${res.status}: ${body.slice(0, 200)}`);
    }
  }
}

/** O remetente de teste do Resend só entrega para o dono da conta, nunca às clientes. */
export const isResendTestSender = (from: string) => /@resend\.dev>?\s*$/i.test(from);

type MailConfig = { RESEND_API_KEY?: string; MAIL_FROM: string };

/** Escolhe o carteiro pelo ambiente (exportada para os testes). */
export function createMailer(
  nodeEnv: string = env.NODE_ENV,
  config: MailConfig = env,
): Mailer | null {
  if (nodeEnv === 'test') return new MemoryMailer();
  if (nodeEnv === 'development') return new ConsoleMailer();
  if (config.RESEND_API_KEY && !isResendTestSender(config.MAIL_FROM)) {
    return new ResendMailer(config.RESEND_API_KEY, config.MAIL_FROM);
  }
  return null;
}

/**
 * O carteiro em uso; null quando não há como enviar e-mails. Fica dentro de um
 * objeto para os testes poderem trocá-lo (ex.: simular "sem e-mail").
 */
export const mail: { mailer: Mailer | null } = { mailer: createMailer() };

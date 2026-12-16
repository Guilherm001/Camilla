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
 * mas ainda não para e-mails às clientes (por isso o carteiro geral continua null).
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

/** Escolhe o carteiro pelo ambiente (exportada para os testes). */
export function createMailer(nodeEnv: string = env.NODE_ENV): Mailer | null {
  if (nodeEnv === 'test') return new MemoryMailer();
  if (nodeEnv === 'development') return new ConsoleMailer();
  return null;
}

/**
 * O carteiro em uso; null quando não há como enviar e-mails. Fica dentro de um
 * objeto para os testes poderem trocá-lo (ex.: simular "sem e-mail").
 */
export const mail: { mailer: Mailer | null } = { mailer: createMailer() };

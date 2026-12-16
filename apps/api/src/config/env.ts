import { z } from 'zod';
import { parseCloudinaryUrl } from '../lib/cloudinary-storage.js';

/** Valor de exemplo do .env.example: nunca pode ser usado em produção. */
export const EXAMPLE_JWT_SECRET = 'troque-por-um-segredo-com-pelo-menos-32-caracteres';

/** Variável opcional: linha vazia no .env conta como "não configurada". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    schema.optional(),
  );

// Valida as variáveis de ambiente na inicialização.
// Se faltar algo ou estiver errado, a API nem sobe — melhor falhar cedo do que em produção.
export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3333),
    DATABASE_URL: z.url(),
    JWT_SECRET: z.string().min(32, 'JWT_SECRET deve ter pelo menos 32 caracteres'),
    WEB_ORIGIN: z.url(),
    // Pasta onde as fotos enviadas são salvas (relativa a apps/api, ou caminho absoluto)
    UPLOADS_DIR: z.string().default('uploads'),
    // Pasta do build do site (apps/web/dist). Preenchida em produção: a API entrega o site
    // no mesmo endereço. Vazia em desenvolvimento (lá quem entrega o site é o Vite).
    WEB_DIST_DIR: optional(z.string().trim().min(1)),
    // Cloudinary (fotos dos produtos), no formato do painel deles:
    // cloudinary://CHAVE:SEGREDO@NOME. Sem ele, as fotos ficam na pasta UPLOADS_DIR.
    CLOUDINARY_URL: optional(
      z.string().transform((value, ctx) => {
        const config = parseCloudinaryUrl(value);
        if (!config) {
          ctx.addIssue({
            code: 'custom',
            message: 'Use o formato cloudinary://CHAVE:SEGREDO@NOME',
          });
          return z.NEVER;
        }
        return config;
      }),
    ),
    // Código do Google Search Console (só o valor de content="..." da tag de verificação)
    GOOGLE_SITE_VERIFICATION: optional(
      z
        .string()
        .trim()
        .regex(/^[\w-]{10,100}$/, 'Cole só o código (o que fica dentro de content="...")'),
    ),
    // Quantos proxies (Render, Railway, Nginx...) existem na frente da API.
    // Sem isso, atrás de um proxy todo mundo pareceria ter o mesmo IP, e o limite
    // de tentativas de login valeria para todos os visitantes juntos.
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
    // Prazo (em horas) para a cliente pagar o pedido. Depois dele, o pedido não pago
    // é cancelado e as peças voltam ao estoque. Entre 1 hora e 7 dias.
    ORDER_PAYMENT_WINDOW_HOURS: z.coerce.number().int().min(1).max(168).default(24),
    // Mercado Pago: "Access Token" das credenciais (de teste ou de produção).
    // Sem ele, a loja funciona, mas o pagamento online fica desligado.
    MERCADO_PAGO_ACCESS_TOKEN: optional(z.string().trim().min(10)),
    // Assinatura secreta dos avisos (webhooks) do Mercado Pago. Sem ela, os avisos são recusados.
    MERCADO_PAGO_WEBHOOK_SECRET: optional(z.string().trim().min(10)),
    // Endereço público da API (https), para o Mercado Pago saber onde mandar os avisos.
    // Ex.: https://api.mylla.com.br. Em localhost não é usado (o Mercado Pago não alcança).
    API_PUBLIC_URL: optional(z.url()),
    // Melhor Envio (cotação de frete com preços dos Correios). Sem o token, a loja usa o
    // frete fixo (R$ 15,00, grátis a partir de R$ 199,00).
    MELHOR_ENVIO_TOKEN: optional(z.string().trim().min(20)),
    // "sandbox" (testes, preços de mentira) ou "production" (preços de verdade)
    MELHOR_ENVIO_ENV: z.enum(['sandbox', 'production']).default('sandbox'),
    // E-mail de contato técnico: o Melhor Envio exige no cabeçalho de cada chamada
    MELHOR_ENVIO_CONTACT_EMAIL: optional(z.email()),
    // Aviso de pedido novo no WhatsApp da vendedora (CallMeBot, gratuito para uso pessoal).
    // Número com 55 + DDD, só dígitos (ex.: 5511999998888), e a chave que o CallMeBot
    // manda no WhatsApp dela na ativação. Sem os dois, o aviso fica desligado.
    SELLER_WHATSAPP: optional(
      z
        .string()
        .transform((value) => value.replace(/\D/g, ''))
        .pipe(z.string().regex(/^55\d{10,11}$/, 'Use 55 + DDD + número, ex.: 5511999998888')),
    ),
    CALLMEBOT_API_KEY: optional(
      z
        .string()
        .trim()
        .regex(/^[\w-]{4,64}$/, 'Cole só a chave (APIKEY) que o CallMeBot mandou'),
    ),
    // Reserva do aviso: o mesmo aviso por e-mail (Resend, grátis até 100 por dia).
    // Sem domínio próprio, o Resend só entrega para o e-mail dono da conta: por isso
    // SELLER_EMAIL precisa ser o e-mail com que a conta do Resend foi criada.
    RESEND_API_KEY: optional(
      z
        .string()
        .trim()
        .regex(/^re_[\w-]{8,}$/, 'Cole a chave do Resend (começa com re_)'),
    ),
    SELLER_EMAIL: optional(z.email('SELLER_EMAIL precisa ser um e-mail')),
    // Remetente. Sem domínio próprio, o Resend exige o endereço de teste dele; com o
    // domínio verificado lá, um endereço do domínio liga também os e-mails às clientes.
    MAIL_FROM: z.string().trim().min(3).default('Mylla Acessórios <onboarding@resend.dev>'),
    // CEP de onde as encomendas saem (origem do frete)
    STORE_CEP: optional(
      z
        .string()
        .transform((value) => value.replace(/\D/g, ''))
        .pipe(z.string().regex(/^\d{8}$/, 'STORE_CEP precisa ter 8 dígitos')),
    ),
  })
  .superRefine((env, ctx) => {
    // Com o Melhor Envio ligado, a origem e o contato são obrigatórios
    if (env.MELHOR_ENVIO_TOKEN) {
      for (const key of ['STORE_CEP', 'MELHOR_ENVIO_CONTACT_EMAIL'] as const) {
        if (!env[key]) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: `Informe ${key} para usar o Melhor Envio`,
          });
        }
      }
    }

    // O aviso no WhatsApp precisa dos dois juntos
    if (Boolean(env.SELLER_WHATSAPP) !== Boolean(env.CALLMEBOT_API_KEY)) {
      const missing = env.SELLER_WHATSAPP ? 'CALLMEBOT_API_KEY' : 'SELLER_WHATSAPP';
      ctx.addIssue({
        code: 'custom',
        path: [missing],
        message: `Informe ${missing} para ligar o aviso no WhatsApp (ou apague a outra)`,
      });
    }

    // O aviso por e-mail também precisa dos dois juntos
    if (Boolean(env.RESEND_API_KEY) !== Boolean(env.SELLER_EMAIL)) {
      const missing = env.RESEND_API_KEY ? 'SELLER_EMAIL' : 'RESEND_API_KEY';
      ctx.addIssue({
        code: 'custom',
        path: [missing],
        message: `Informe ${missing} para ligar o aviso por e-mail (ou apague a outra)`,
      });
    }

    if (env.NODE_ENV !== 'production') return;
    // Regras extras para produção
    if (env.JWT_SECRET === EXAMPLE_JWT_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'Em produção, troque o JWT_SECRET de exemplo por um segredo aleatório',
      });
    }
    if (!env.WEB_ORIGIN.startsWith('https://')) {
      ctx.addIssue({
        code: 'custom',
        path: ['WEB_ORIGIN'],
        message: 'Em produção, o site precisa usar HTTPS (o cookie de login é "secure")',
      });
    }
  });

export type Env = z.output<typeof envSchema>;

/**
 * No Render, o endereço público do serviço (https://nome.onrender.com) vem pronto em
 * RENDER_EXTERNAL_URL. Como lá o site e a API ficam no mesmo endereço, ele serve de
 * padrão para WEB_ORIGIN e API_PUBLIC_URL (quem preencher essas variáveis manda).
 */
export function withHostingDefaults(vars: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const external = vars.RENDER_EXTERNAL_URL?.trim();
  if (!external) return vars;
  return {
    ...vars,
    WEB_ORIGIN: vars.WEB_ORIGIN?.trim() || external,
    API_PUBLIC_URL: vars.API_PUBLIC_URL?.trim() || external,
  };
}

const parsed = envSchema.safeParse(withHostingDefaults(process.env));

if (!parsed.success) {
  console.error('❌ Variáveis de ambiente inválidas:');
  console.error(z.prettifyError(parsed.error));
  process.exit(1);
}

export const env: Env = parsed.data;

import { z } from 'zod';

// Estes schemas são usados nos DOIS lados:
// - no front, para mostrar o erro no formulário antes de enviar (conforto);
// - na API, para recusar qualquer dado inválido (segurança — o front pode ser burlado).

export const nameSchema = z
  .string({ error: 'Informe o nome' })
  .trim()
  .min(2, 'O nome precisa ter pelo menos 2 letras')
  .max(100, 'O nome pode ter no máximo 100 caracteres');

export const emailSchema = z
  .string({ error: 'Informe o e-mail' })
  .trim()
  .toLowerCase() // "Ana@Email.com" e "ana@email.com" são o mesmo cliente
  .min(1, 'Informe o e-mail')
  .pipe(z.email('E-mail inválido').max(254, 'E-mail muito longo'));

export const passwordSchema = z
  .string({ error: 'Informe a senha' })
  .min(8, 'A senha precisa ter pelo menos 8 caracteres')
  .max(128, 'A senha pode ter no máximo 128 caracteres')
  .regex(/[a-zA-Z]/, 'A senha precisa ter pelo menos uma letra')
  .regex(/\d/, 'A senha precisa ter pelo menos um número');

/** Aceita "(11) 98765-4321", "11987654321" etc. e guarda só os dígitos. */
export const phoneSchema = z
  .string({ error: 'Informe o telefone' })
  .transform((value) => value.replace(/\D/g, ''))
  .pipe(z.string().regex(/^\d{10,11}$/, 'Telefone inválido (informe com DDD)'));

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  phone: phoneSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  // No login não repetimos as regras de força da senha: só precisa ter sido digitada.
  password: z.string({ error: 'Informe a senha' }).min(1, 'Informe a senha').max(128),
});

/** O que o formulário envia (antes das transformações). */
export type RegisterInput = z.input<typeof registerSchema>;
/** O que a API recebe depois de validar (ex.: telefone só com dígitos). */
export type RegisterData = z.output<typeof registerSchema>;
export type LoginInput = z.input<typeof loginSchema>;

// "Esqueci minha senha"
export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z.object({
  // Código aleatório que veio no link do e-mail (43 caracteres hoje)
  token: z
    .string({ error: 'Link inválido' })
    .trim()
    .regex(/^[\w-]{20,100}$/, 'Link inválido'),
  password: passwordSchema,
});

export type ForgotPasswordInput = z.input<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.output<typeof resetPasswordSchema>;

/** GET /api/auth/options: o que está ligado no login. */
export type AuthOptions = {
  /** false quando a loja ainda não tem como enviar e-mails */
  passwordReset: boolean;
};

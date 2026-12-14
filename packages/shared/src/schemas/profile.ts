import { z } from 'zod';
import { isValidCpf } from '../validators/cpf.js';
import { emailSchema, nameSchema, passwordSchema, phoneSchema } from './auth.js';

/** Campo opcional do formulário: vazio ("" ou null) vira null. */
const emptyToNull = (value: string | null | undefined) =>
  value == null || value.trim() === '' ? null : value;

/** Aceita "529.982.247-25" ou "52998224725" e guarda só os dígitos. */
export const cpfSchema = z
  .string()
  .transform((value) => value.replace(/\D/g, ''))
  .refine(isValidCpf, 'CPF inválido');

/** Data no formato do <input type="date">: "AAAA-MM-DD". */
export const birthDateSchema = z.iso
  .date('Data inválida')
  .refine((value) => value >= '1900-01-01', 'Data inválida')
  .refine(
    (value) => value <= new Date().toISOString().slice(0, 10),
    'A data não pode ser no futuro',
  );

export const updateProfileSchema = z.object({
  name: nameSchema,
  phone: phoneSchema,
  // CPF e nascimento são opcionais (LGPD: só pedimos o necessário).
  // O CPF passa a ser exigido apenas no checkout, numa etapa futura.
  cpf: z.string().nullish().transform(emptyToNull).pipe(cpfSchema.nullable()),
  birthDate: z.string().nullish().transform(emptyToNull).pipe(birthDateSchema.nullable()),
});

const currentPasswordSchema = z
  .string({ error: 'Informe sua senha atual' })
  .min(1, 'Informe sua senha atual')
  .max(128);

export const changeEmailSchema = z.object({
  email: emailSchema,
  currentPassword: currentPasswordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: currentPasswordSchema,
  newPassword: passwordSchema,
});

export const deleteAccountSchema = z.object({
  currentPassword: currentPasswordSchema,
});

export type UpdateProfileInput = z.input<typeof updateProfileSchema>;
export type UpdateProfileData = z.output<typeof updateProfileSchema>;
export type ChangeEmailInput = z.input<typeof changeEmailSchema>;
export type ChangePasswordInput = z.input<typeof changePasswordSchema>;
export type DeleteAccountInput = z.input<typeof deleteAccountSchema>;

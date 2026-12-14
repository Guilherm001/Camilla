import { z } from 'zod';

// prettier-ignore
export const BRAZIL_STATES = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
] as const;
export type BrazilState = (typeof BRAZIL_STATES)[number];

/** Quantos endereços cada cliente pode ter. */
export const MAX_ADDRESSES = 10;

const text = (label: string, max: number) =>
  z
    .string({ error: `Informe ${label}` })
    .trim()
    .min(1, `Informe ${label}`)
    .max(max, `Máximo de ${max} caracteres`);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres`)
    .nullish()
    .transform((value) => value || null); // "" vira null

/** Aceita "01310-100" ou "01310100" e guarda só os dígitos. */
export const cepSchema = z
  .string({ error: 'Informe o CEP' })
  .transform((value) => value.replace(/\D/g, ''))
  .pipe(z.string().regex(/^\d{8}$/, 'CEP inválido'));

export const addressSchema = z.object({
  label: optionalText(40),
  cep: cepSchema,
  street: text('a rua', 200),
  number: text('o número', 20),
  complement: optionalText(100),
  district: text('o bairro', 100),
  city: text('a cidade', 100),
  state: z.enum(BRAZIL_STATES, { error: 'Escolha o estado' }),
  isDefault: z.boolean().optional().default(false),
});

export type AddressInput = z.input<typeof addressSchema>;
export type AddressData = z.output<typeof addressSchema>;

/** Endereço como a API devolve. */
export type Address = {
  id: string;
  label: string | null;
  cep: string;
  street: string;
  number: string;
  complement: string | null;
  district: string;
  city: string;
  state: BrazilState;
  isDefault: boolean;
};

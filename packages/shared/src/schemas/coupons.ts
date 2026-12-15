import { z } from 'zod';
import { cartSchema } from './cart.js';

// ---------------------------------------------------------------------------
// Cupons de desconto. O desconto vale sobre as peças, nunca sobre o frete.
// ---------------------------------------------------------------------------

export const COUPON_TYPES = ['PERCENT', 'FIXED'] as const;
export type CouponType = (typeof COUPON_TYPES)[number];

/** Maior porcentagem permitida (evita um 100% digitado sem querer). */
export const MAX_COUPON_PERCENT = 90;
/** Depois do desconto, as peças custam pelo menos isto (o pagamento online não aceita R$ 0). */
export const MIN_PRODUCTS_AFTER_DISCOUNT_CENTS = 100;

/** Código do cupom: a cliente digita de qualquer jeito, guardamos em MAIÚSCULAS. */
export const couponCodeSchema = z
  .string({ error: 'Informe o código' })
  .trim()
  .toUpperCase()
  .min(3, 'Mínimo de 3 caracteres')
  .max(30, 'Máximo de 30 caracteres')
  .regex(/^[A-Z0-9_-]+$/, 'Use só letras sem acento, números, - ou _');

const optionalDate = z.iso
  .date('Data inválida')
  .nullish()
  .transform((v) => v ?? null);

/** Admin: criar ou editar um cupom. Datas no formato AAAA-MM-DD (horário de Brasília). */
export const couponSchema = z
  .object({
    code: couponCodeSchema,
    note: z
      .string()
      .trim()
      .max(100, 'Máximo de 100 caracteres')
      .nullish()
      .transform((v) => v || null),
    type: z.enum(COUPON_TYPES, { error: 'Escolha o tipo de desconto' }),
    // PERCENT: 10 = 10%. FIXED: centavos (1500 = R$ 15,00)
    value: z
      .number({ error: 'Informe o valor do desconto' })
      .int('Valor inválido')
      .positive('O desconto precisa ser maior que zero')
      .max(10_000_000, 'Valor alto demais'),
    minSubtotalCents: z
      .number()
      .int()
      .positive('A compra mínima precisa ser maior que zero')
      .max(10_000_000, 'Valor alto demais')
      .nullish()
      .transform((v) => v ?? null),
    startsOn: optionalDate,
    endsOn: optionalDate,
    maxUses: z
      .number()
      .int('Use um número inteiro')
      .min(1, 'O limite mínimo é 1 uso')
      .max(100_000, 'Limite alto demais')
      .nullish()
      .transform((v) => v ?? null),
    onePerCustomer: z.boolean().default(true),
    isActive: z.boolean().default(true),
  })
  .refine((c) => c.type !== 'PERCENT' || c.value <= MAX_COUPON_PERCENT, {
    message: `A porcentagem máxima é ${MAX_COUPON_PERCENT}%`,
    path: ['value'],
  })
  .refine((c) => !c.startsOn || !c.endsOn || c.endsOn >= c.startsOn, {
    message: 'O fim precisa ser depois do início',
    path: ['endsOn'],
  });

export type CouponInput = z.input<typeof couponSchema>;
export type CouponData = z.output<typeof couponSchema>;

/** POST /api/coupons/check — a cliente confere o cupom antes de fechar o pedido. */
export const couponCheckSchema = z.object({
  // Código num formato impossível só recebe "cupom inválido" (não explica o formato)
  code: z
    .string({ error: 'Informe o cupom' })
    .trim()
    .toUpperCase()
    .min(1, 'Informe o cupom')
    .max(30),
  items: cartSchema.shape.items.min(1, 'Sua sacola está vazia'),
});

export type CouponCheckInput = z.input<typeof couponCheckSchema>;

/** Cupom aceito: o desconto calculado para a sacola enviada. */
export type CouponCheckResult = {
  code: string;
  discountCents: number;
  /** Ex.: "10% de desconto nas peças" */
  description: string;
};

/** Cupom na lista do painel. */
export type AdminCoupon = Omit<CouponData, 'type'> & {
  id: string;
  type: CouponType;
  /** Pedidos que usaram o cupom (cancelados não contam) */
  usedCount: number;
  createdAt: string;
};

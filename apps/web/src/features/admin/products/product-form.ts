import { z } from 'zod';
import {
  DEFAULT_PRODUCT_WEIGHT_GRAMS,
  MAX_PRODUCT_WEIGHT_GRAMS,
  MAX_VARIANTS_PER_PRODUCT,
  productSchema,
  variantKey,
  type AdminProduct,
  type ProductInput,
} from '@loja/shared';
import { centsToInput, parseMoney } from '../../../lib/money';

// O formulário trabalha com TEXTO ("49,90", "5"), porque é isso que a pessoa digita.
// Na hora de enviar, convertemos para o formato da API (centavos e números).
// A API valida tudo de novo com o productSchema: a validação daqui é para dar
// retorno rápido na tela, não para proteger nada.

const attribute = z.string().trim().max(40, 'Máximo de 40 caracteres');

const variantFormSchema = z.object({
  /** id da variação no banco (vazio = variação nova). Não chamamos de "id" porque o
   *  useFieldArray do react-hook-form já usa esse nome para controle interno. */
  variantId: z.string().optional(),
  color: attribute,
  size: attribute,
  model: attribute,
  stock: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Use um número inteiro')
    .refine((v) => Number(v) <= 100_000, 'Estoque alto demais'),
  sku: z
    .string()
    .trim()
    .max(40, 'Máximo de 40 caracteres')
    .regex(/^[A-Za-z0-9-]*$/, 'Use só letras, números e hífen'),
  isActive: z.boolean(),
});

export const productFormSchema = z
  .object({
    name: productSchema.shape.name,
    description: productSchema.shape.description,
    price: z
      .string()
      .refine((v) => (parseMoney(v) ?? 0) > 0, 'Informe um preço válido, ex.: 49,90'),
    promoPrice: z
      .string()
      .refine(
        (v) => !v.trim() || (parseMoney(v) ?? 0) > 0,
        'Informe um preço válido ou deixe em branco',
      ),
    categoryId: z.string().min(1, 'Escolha a categoria'),
    weight: z
      .string()
      .refine((v) => /^\d+$/.test(v.trim()), 'Informe o peso em gramas, só números')
      .refine(
        (v) => Number(v) >= 1 && Number(v) <= MAX_PRODUCT_WEIGHT_GRAMS,
        `Use de 1 a ${MAX_PRODUCT_WEIGHT_GRAMS} gramas`,
      ),
    isActive: z.boolean(),
    isFeatured: z.boolean(),
    collectionIds: z.array(z.string()),
    variants: z
      .array(variantFormSchema)
      .min(1, 'Cadastre pelo menos uma variação')
      .max(MAX_VARIANTS_PER_PRODUCT, `Máximo de ${MAX_VARIANTS_PER_PRODUCT} variações`),
  })
  .superRefine((data, ctx) => {
    const price = parseMoney(data.price);
    const promo = parseMoney(data.promoPrice);
    if (price && promo && promo >= price) {
      ctx.addIssue({
        code: 'custom',
        path: ['promoPrice'],
        message: 'O preço promocional precisa ser menor que o preço normal',
      });
    }

    // Aponta o erro na própria linha repetida, para a pessoa achar fácil
    const seenCombos = new Set<string>();
    const seenSkus = new Set<string>();
    data.variants.forEach((variant, index) => {
      const key = variantKey({
        color: variant.color.trim() || null,
        size: variant.size.trim() || null,
        model: variant.model.trim() || null,
      });
      if (seenCombos.has(key)) {
        ctx.addIssue({
          code: 'custom',
          path: ['variants', index, 'color'],
          message: 'Combinação repetida (mesma cor, tamanho e modelo)',
        });
      }
      seenCombos.add(key);

      const sku = variant.sku.trim().toUpperCase();
      if (sku && seenSkus.has(sku)) {
        ctx.addIssue({
          code: 'custom',
          path: ['variants', index, 'sku'],
          message: 'Código repetido',
        });
      }
      if (sku) seenSkus.add(sku);
    });
  });

export type ProductFormValues = z.input<typeof productFormSchema>;
export type VariantFormValues = ProductFormValues['variants'][number];

export const emptyVariant = (): VariantFormValues => ({
  color: '',
  size: '',
  model: '',
  stock: '0',
  sku: '',
  isActive: true,
});

/** Produto da API -> valores do formulário */
export function toFormValues(product?: AdminProduct): ProductFormValues {
  if (!product) {
    return {
      name: '',
      description: '',
      price: '',
      promoPrice: '',
      categoryId: '',
      weight: String(DEFAULT_PRODUCT_WEIGHT_GRAMS),
      isActive: true,
      isFeatured: false,
      collectionIds: [],
      variants: [emptyVariant()],
    };
  }
  return {
    name: product.name,
    description: product.description,
    price: centsToInput(product.priceCents),
    promoPrice: centsToInput(product.promoPriceCents),
    categoryId: product.categoryId,
    weight: String(product.weightGrams),
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    collectionIds: product.collectionIds,
    variants: product.variants.map((v) => ({
      variantId: v.id,
      color: v.color ?? '',
      size: v.size ?? '',
      model: v.model ?? '',
      stock: String(v.stock),
      sku: v.sku,
      isActive: v.isActive,
    })),
  };
}

/**
 * "Duplicar": um produto novo com os dados de outro. Fica de fora o que é
 * próprio de cada peça: estoque (começa em 0), códigos (gerados de novo) e fotos.
 * A cópia começa inativa, para não aparecer na loja antes de ganhar fotos.
 */
export function toCopyValues(product: AdminProduct): ProductFormValues {
  return {
    ...toFormValues(product),
    name: `${product.name} (cópia)`.slice(0, 120),
    isActive: false,
    isFeatured: false,
    variants: product.variants.map((v) => ({
      ...emptyVariant(),
      color: v.color ?? '',
      size: v.size ?? '',
      model: v.model ?? '',
      isActive: v.isActive,
    })),
  };
}

/** Valores do formulário (já validados) -> corpo que a API espera */
export function toProductInput(values: ProductFormValues): ProductInput {
  return {
    name: values.name,
    description: values.description,
    priceCents: parseMoney(values.price)!,
    promoPriceCents: parseMoney(values.promoPrice),
    categoryId: values.categoryId,
    weightGrams: Number(values.weight),
    isActive: values.isActive,
    isFeatured: values.isFeatured,
    collectionIds: values.collectionIds,
    variants: values.variants.map((v) => ({
      id: v.variantId || undefined,
      color: v.color || null,
      size: v.size || null,
      model: v.model || null,
      stock: Number(v.stock),
      sku: v.sku.toUpperCase() || null,
      isActive: v.isActive,
    })),
  };
}

/** Nome do campo na API -> nome do campo no formulário (para mostrar os erros no lugar certo) */
export const serverFieldMap: Record<string, keyof ProductFormValues> = {
  name: 'name',
  description: 'description',
  priceCents: 'price',
  promoPriceCents: 'promoPrice',
  categoryId: 'categoryId',
  collectionIds: 'collectionIds',
  weightGrams: 'weight',
};

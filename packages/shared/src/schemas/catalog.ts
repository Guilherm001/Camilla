import { z } from 'zod';

// ---------------------------------------------------------------------------
// Limites do catálogo
// ---------------------------------------------------------------------------

export const MAX_VARIANTS_PER_PRODUCT = 100;
export const MAX_IMAGES_PER_PRODUCT = 10;
export const MAX_IMAGE_SIZE_MB = 5;
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
/** Abaixo deste estoque a vitrine mostra "últimas unidades". */
export const LOW_STOCK_THRESHOLD = 3;

// ---------------------------------------------------------------------------
// Admin: categorias
// ---------------------------------------------------------------------------

export const categorySchema = z.object({
  name: z
    .string({ error: 'Informe o nome' })
    .trim()
    .min(2, 'O nome precisa ter pelo menos 2 letras')
    .max(60, 'Máximo de 60 caracteres'),
});

export type CategoryInput = z.input<typeof categorySchema>;

/** Nova ordem de uma lista (categorias, destaques): os ids do primeiro ao último. */
export const reorderSchema = z.object({
  ids: z
    .array(z.uuid('Item inválido'), { error: 'Envie a lista em ordem' })
    .min(1, 'Envie a lista em ordem')
    .max(500)
    .refine((ids) => new Set(ids).size === ids.length, 'Item repetido na lista'),
});

export type ReorderInput = z.infer<typeof reorderSchema>;

/** Quantas peças a seção "Novidades" da página inicial mostra. */
export const NEW_ARRIVALS_LIMIT = 8;

/**
 * A lista inteira da seção "Novidades", do primeiro ao último. Quem não está na
 * lista sai da seção; lista vazia esconde a seção.
 */
export const newArrivalsSchema = z.object({
  ids: z
    .array(z.uuid('Item inválido'), { error: 'Envie a lista de peças' })
    .max(50, 'No máximo 50 peças')
    .refine((ids) => new Set(ids).size === ids.length, 'Peça repetida na lista'),
});

export type NewArrivalsInput = z.infer<typeof newArrivalsSchema>;

// ---------------------------------------------------------------------------
// Admin: coleções (etiquetas de campanha, ex.: "Natal", "Dia das Mães")
// ---------------------------------------------------------------------------

/** Quantas coleções um produto pode ter ao mesmo tempo. */
export const MAX_COLLECTIONS_PER_PRODUCT = 20;

export const collectionSchema = z.object({
  name: z
    .string({ error: 'Informe o nome' })
    .trim()
    .min(2, 'O nome precisa ter pelo menos 2 letras')
    .max(60, 'Máximo de 60 caracteres'),
  // Desligada: some da loja, mas os produtos continuam marcados nela
  isActive: z.boolean().default(true),
});

export type CollectionInput = z.input<typeof collectionSchema>;

// ---------------------------------------------------------------------------
// Admin: produtos
// ---------------------------------------------------------------------------

/** Preço em centavos: inteiro, maior que zero, até R$ 100.000,00. */
const priceCentsSchema = z
  .number({ error: 'Informe o preço' })
  .int('Preço inválido')
  .positive('O preço precisa ser maior que zero')
  .max(10_000_000, 'Preço alto demais');

const optionalAttribute = z
  .string()
  .trim()
  .max(40, 'Máximo de 40 caracteres')
  .nullish()
  .transform((value) => value || null); // "" vira null

export const variantSchema = z.object({
  /** Presente ao editar uma variante que já existe; ausente para uma nova. */
  id: z.uuid().optional(),
  /** Código interno. Se vier vazio, a API gera um automaticamente. */
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .max(40, 'Máximo de 40 caracteres')
    .regex(/^[A-Z0-9-]*$/, 'Use só letras, números e hífen')
    .nullish()
    .transform((value) => value || null),
  color: optionalAttribute,
  size: optionalAttribute,
  model: optionalAttribute,
  stock: z
    .number({ error: 'Informe o estoque' })
    .int('Estoque inválido')
    .min(0, 'O estoque não pode ser negativo')
    .max(100_000, 'Estoque alto demais'),
  isActive: z.boolean().default(true),
});

/** Chave que identifica a combinação cor/tamanho/modelo (ignorando maiúsculas). */
export const variantKey = (v: {
  color: string | null;
  size: string | null;
  model: string | null;
}) => [v.color, v.size, v.model].map((part) => (part ?? '').toLowerCase()).join('|');

/** Peso padrão de uma peça (gramas), usado quando o produto não informa. */
export const DEFAULT_PRODUCT_WEIGHT_GRAMS = 50;
export const MAX_PRODUCT_WEIGHT_GRAMS = 5000;

export const productSchema = z
  .object({
    name: z
      .string({ error: 'Informe o nome' })
      .trim()
      .min(2, 'O nome precisa ter pelo menos 2 letras')
      .max(120, 'Máximo de 120 caracteres'),
    description: z
      .string({ error: 'Informe a descrição' })
      .trim()
      .min(1, 'Informe a descrição')
      .max(5000, 'Máximo de 5000 caracteres'),
    priceCents: priceCentsSchema,
    promoPriceCents: priceCentsSchema.nullish().transform((value) => value ?? null),
    categoryId: z.uuid('Escolha a categoria'),
    // Peso de uma unidade em gramas (para o frete). Sem informar, vale 50 g.
    weightGrams: z
      .number({ error: 'Informe o peso' })
      .int('Use um número inteiro de gramas')
      .min(1, 'O peso mínimo é 1 g')
      .max(MAX_PRODUCT_WEIGHT_GRAMS, 'O peso máximo é 5 kg')
      .default(DEFAULT_PRODUCT_WEIGHT_GRAMS),
    isActive: z.boolean().default(true),
    // Fileira "Destaques" da página inicial
    isFeatured: z.boolean().default(false),
    // Coleções em que o produto aparece (além da categoria)
    collectionIds: z
      .array(z.uuid('Coleção inválida'))
      .max(MAX_COLLECTIONS_PER_PRODUCT, `Máximo de ${MAX_COLLECTIONS_PER_PRODUCT} coleções`)
      .default([])
      .transform((ids) => [...new Set(ids)]),
    variants: z
      .array(variantSchema)
      .min(1, 'Cadastre pelo menos uma variação')
      .max(MAX_VARIANTS_PER_PRODUCT, `Máximo de ${MAX_VARIANTS_PER_PRODUCT} variações`),
  })
  .refine((p) => p.promoPriceCents === null || p.promoPriceCents < p.priceCents, {
    message: 'O preço promocional precisa ser menor que o preço normal',
    path: ['promoPriceCents'],
  })
  .refine((p) => new Set(p.variants.map(variantKey)).size === p.variants.length, {
    message: 'Existem variações repetidas (mesma cor, tamanho e modelo)',
    path: ['variants'],
  })
  .refine(
    (p) => {
      const skus = p.variants.map((v) => v.sku).filter(Boolean);
      return new Set(skus).size === skus.length;
    },
    { message: 'Existem códigos (SKU) repetidos', path: ['variants'] },
  );

export type ProductInput = z.input<typeof productSchema>;
export type ProductData = z.output<typeof productSchema>;
export type VariantInput = z.input<typeof variantSchema>;

/** Ajuste rápido de estoque: soma (ou subtrai) ao que já existe. */
export const stockAdjustSchema = z.object({
  delta: z
    .number({ error: 'Informe a quantidade' })
    .int('Use um número inteiro')
    .min(-1000)
    .max(1000)
    .refine((n) => n !== 0, 'Informe uma quantidade diferente de zero'),
});

export const imageOrderSchema = z.object({
  imageIds: z.array(z.uuid()).max(MAX_IMAGES_PER_PRODUCT),
});

// ---------------------------------------------------------------------------
// Filtros de listagem (query string: ?search=anel&category=aneis&page=2)
// ---------------------------------------------------------------------------

export const PRODUCT_SORTS = ['newest', 'price_asc', 'price_desc', 'name'] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export const productListQuerySchema = z.object({
  search: z.string().trim().max(100).optional().catch(undefined),
  category: z.string().trim().max(80).optional().catch(undefined), // slug da categoria
  collection: z.string().trim().max(80).optional().catch(undefined), // slug da coleção
  sort: z.enum(PRODUCT_SORTS).catch('newest'),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
  pageSize: z.coerce.number().int().min(1).max(48).catch(12),
});

/** Filtros do admin: também pode ver inativos e filtrar por id de categoria. */
export const adminProductListQuerySchema = productListQuerySchema.extend({
  status: z.enum(['all', 'active', 'inactive']).catch('all'),
  // low: alguma variação à venda com LOW_STOCK_THRESHOLD ou menos; out: alguma esgotada
  stock: z.enum(['all', 'low', 'out']).catch('all'),
  pageSize: z.coerce.number().int().min(1).max(100).catch(20),
});

// Filtros que o front envia: todos opcionais (a API completa com os valores padrão)
/** Favoritos ficam no navegador da cliente; a loja guarda no máximo este tanto. */
export const MAX_FAVORITES = 100;

/**
 * GET /api/favorites?ids=a,b,c — busca os cards dos favoritos.
 * Ids estranhos são ignorados (o localStorage pode ter sido editado à mão).
 */
export const favoritesQuerySchema = z.object({
  ids: z
    .string()
    .catch('')
    .default('')
    .transform((value) =>
      [...new Set(value.split(','))]
        .filter((id) => z.uuid().safeParse(id).success)
        .slice(0, MAX_FAVORITES),
    ),
});

export type ProductListQuery = Partial<z.output<typeof productListQuerySchema>>;
export type AdminProductListQuery = Partial<z.output<typeof adminProductListQuerySchema>>;

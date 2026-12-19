import type { PublicHomeBanner } from '../schemas/banner.js';
// Formatos em que a API devolve o catálogo.

export type Paginated<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type ProductImage = { id: string; url: string; alt: string | null };

/** Categoria na vitrine (só conta produtos ativos). */
export type CategorySummary = {
  id: string;
  name: string;
  slug: string;
  productCount: number;
  /** Foto de capa: a peça em destaque (ou a mais nova) da categoria, em tamanho pequeno */
  imageUrl: string | null;
};

/** Coleção na vitrine (só as ligadas e com produtos ativos). */
export type CollectionSummary = { id: string; name: string; slug: string; productCount: number };

/** Produto num card da vitrine. */
export type ProductCard = {
  id: string;
  name: string;
  slug: string;
  priceCents: number;
  promoPriceCents: number | null;
  category: { name: string; slug: string };
  image: ProductImage | null;
  inStock: boolean;
};

/** Variação como a vitrine mostra: sem o número exato do estoque. */
export type PublicVariant = {
  id: string;
  color: string | null;
  size: string | null;
  model: string | null;
  inStock: boolean;
  lowStock: boolean; // "últimas unidades"
};

/** Página do produto. */
export type ProductDetail = Omit<ProductCard, 'image'> & {
  description: string;
  images: ProductImage[];
  variants: PublicVariant[];
};

// ----- Admin -----

export type AdminCategory = { id: string; name: string; slug: string; productCount: number };

export type AdminCollection = {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  productCount: number;
};

export type AdminVariant = {
  id: string;
  sku: string;
  color: string | null;
  size: string | null;
  model: string | null;
  stock: number;
  isActive: boolean;
};

export type AdminProductRow = {
  id: string;
  name: string;
  slug: string;
  priceCents: number;
  promoPriceCents: number | null;
  isActive: boolean;
  isFeatured: boolean;
  category: { id: string; name: string };
  image: ProductImage | null;
  totalStock: number;
  variantCount: number;
  /** Variações à venda com estoque 0 (para o aviso "esgotada") */
  outOfStockCount: number;
  /** Variações para o ajuste rápido de estoque na lista */
  variants: AdminStockVariant[];
  updatedAt: string;
};

/** Variação no ajuste rápido de estoque. */
export type AdminStockVariant = {
  id: string;
  color: string | null;
  size: string | null;
  model: string | null;
  stock: number;
  isActive: boolean;
};

export type AdminProduct = {
  id: string;
  name: string;
  slug: string;
  description: string;
  priceCents: number;
  promoPriceCents: number | null;
  weightGrams: number;
  isActive: boolean;
  isFeatured: boolean;
  categoryId: string;
  collectionIds: string[];
  variants: AdminVariant[];
  images: ProductImage[];
  createdAt: string;
  updatedAt: string;
};

/** Painel: um produto da fileira de destaques ou das novidades (inclusive os desativados). */
export type FeaturedProduct = ProductCard & { isActive: boolean };

/** GET /api/home: o que a página inicial mostra além da vitrine. */

export type HomeContent = {
  /** Banner do topo; null quando está desligado ou sem foto (fica o destaque padrão) */
  banner: PublicHomeBanner | null;
  /**
   * Fileira de produtos: os marcados como destaque pela loja; sem nenhum marcado,
   * os mais vendidos. Lista vazia: a fileira não aparece.
   */
  highlights: { title: 'Destaques' | 'Mais vendidos'; products: ProductCard[] };
  /** Seção "Novidades", na ordem escolhida pela loja (só as ativas). Vazia: a seção some. */
  newArrivals: ProductCard[];
  /** A loja tem alguma peça à venda? (sem nenhuma, a página mostra "Novidades a caminho") */
  hasProducts: boolean;
};

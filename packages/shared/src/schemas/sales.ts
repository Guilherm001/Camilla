import { z } from 'zod';
import { emailSchema, nameSchema, phoneSchema } from './auth.js';

// ---------------------------------------------------------------------------
// Controle da loja: clientes cadastradas pela vendedora, vendas fora do site,
// compras de mercadoria, despesas e o relatório de vendas.
// Dinheiro sempre em centavos; datas no formato AAAA-MM-DD (horário de Brasília).
// ---------------------------------------------------------------------------

const MAX_MONEY_CENTS = 100_000_00; // R$ 100.000,00

const money = (label: string) =>
  z
    .number({ error: `Informe ${label}` })
    .int('Valor inválido')
    .min(0, 'O valor não pode ser negativo')
    .max(MAX_MONEY_CENTS, 'Valor muito alto');

/** Texto opcional: vazio vira null. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres`)
    .nullish()
    .transform((v) => v || null);

/** Dia no formato AAAA-MM-DD. */
export const daySchema = z.iso.date('Data inválida');

// ----- Opções (com os nomes que aparecem na tela) -----

export const SALE_CHANNELS = ['INSTAGRAM', 'WHATSAPP', 'IN_PERSON', 'FAIR', 'OTHER'] as const;
export type SaleChannel = (typeof SALE_CHANNELS)[number];
export const SALE_CHANNEL_LABELS: Record<SaleChannel, string> = {
  INSTAGRAM: 'Instagram',
  WHATSAPP: 'WhatsApp',
  IN_PERSON: 'Pessoalmente',
  FAIR: 'Feira / evento',
  OTHER: 'Outro',
};

export const MANUAL_PAYMENT_METHODS = [
  'PIX',
  'CASH',
  'CREDIT_CARD',
  'DEBIT_CARD',
  'OTHER',
] as const;
export type ManualPaymentMethod = (typeof MANUAL_PAYMENT_METHODS)[number];
export const MANUAL_PAYMENT_LABELS: Record<ManualPaymentMethod, string> = {
  PIX: 'Pix',
  CASH: 'Dinheiro',
  CREDIT_CARD: 'Cartão de crédito',
  DEBIT_CARD: 'Cartão de débito',
  OTHER: 'Outro',
};

export const EXPENSE_CATEGORIES = ['PACKAGING', 'SHIPPING', 'FEES', 'MARKETING', 'OTHER'] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  PACKAGING: 'Embalagens',
  SHIPPING: 'Frete / envios',
  FEES: 'Taxas',
  MARKETING: 'Divulgação',
  OTHER: 'Outros',
};

// ---------------------------------------------------------------------------
// Clientes cadastradas pela vendedora
// ---------------------------------------------------------------------------

export const storeCustomerSchema = z.object({
  name: nameSchema,
  phone: z
    .string()
    .nullish()
    .transform((v) => (v && v.trim() ? v : null))
    .pipe(phoneSchema.nullable()),
  email: z
    .string()
    .nullish()
    .transform((v) => (v && v.trim() ? v : null))
    .pipe(emailSchema.nullable()),
  instagram: z
    .string()
    .trim()
    .transform((v) => v.replace(/^@+/, ''))
    .pipe(
      z
        .string()
        .max(30, 'Máximo de 30 caracteres')
        .regex(/^[A-Za-z0-9._]*$/, 'Use só o nome do perfil, ex.: maria.silva'),
    )
    .nullish()
    .transform((v) => v || null),
  notes: optionalText(500),
});

export type StoreCustomerInput = z.input<typeof storeCustomerSchema>;
export type StoreCustomerData = z.output<typeof storeCustomerSchema>;

export const storeCustomerListQuerySchema = z.object({
  search: z.string().trim().max(100).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
  pageSize: z.coerce.number().int().min(1).max(100).catch(20),
});
export type StoreCustomerListQuery = Partial<z.output<typeof storeCustomerListQuerySchema>>;

/** Ficha na lista de "Clientes cadastradas por você". */
export type StoreCustomerRow = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  instagram: string | null;
  notes: string | null;
  salesCount: number;
  totalSpentCents: number;
  lastPurchaseAt: string | null;
  createdAt: string;
};

/** Busca de cliente no formulário de venda: fichas da vendedora e clientes do site. */
export type CustomerOption = {
  kind: 'store' | 'site';
  id: string;
  name: string;
  /** Telefone, e-mail ou @ (para diferenciar nomes iguais) */
  detail: string | null;
};

// ---------------------------------------------------------------------------
// Vendas fora do site
// ---------------------------------------------------------------------------

export const MAX_SALE_ITEMS = 50;

export const manualSaleItemSchema = z
  .object({
    // Peça do catálogo (baixa o estoque)...
    variantId: z.uuid('Peça inválida').nullish(),
    // ...ou um item livre, só com o nome (ex.: "Kit presente")
    name: optionalText(120),
    quantity: z
      .number({ error: 'Informe a quantidade' })
      .int('Use um número inteiro')
      .min(1, 'Quantidade mínima: 1')
      .max(999, 'Quantidade alta demais'),
    unitPriceCents: money('o preço'),
  })
  .refine((item) => item.variantId || item.name, {
    message: 'Escolha a peça ou escreva o nome do item',
    path: ['name'],
  });

export const manualSaleSchema = z
  .object({
    customer: z
      .object({ kind: z.enum(['store', 'site']), id: z.uuid('Cliente inválida') })
      .nullish()
      .transform((v) => v ?? null),
    channel: z.enum(SALE_CHANNELS, { error: 'Escolha onde a venda aconteceu' }),
    paymentMethod: z.enum(MANUAL_PAYMENT_METHODS, { error: 'Escolha a forma de pagamento' }),
    soldOn: daySchema,
    items: z
      .array(manualSaleItemSchema)
      .min(1, 'Adicione pelo menos uma peça')
      .max(MAX_SALE_ITEMS, `No máximo ${MAX_SALE_ITEMS} itens por venda`),
    discountCents: money('o desconto').default(0),
    shippingCents: money('a entrega').default(0),
    notes: optionalText(500),
  })
  .refine(
    (sale) =>
      sale.discountCents <=
      sale.items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0),
    { message: 'O desconto não pode ser maior que o valor das peças', path: ['discountCents'] },
  );

export type ManualSaleInput = z.input<typeof manualSaleSchema>;
export type ManualSaleData = z.output<typeof manualSaleSchema>;

/** Filtro por período das listas (vendas, compras, despesas). */
export const periodListQuerySchema = z.object({
  from: daySchema.optional().catch(undefined),
  to: daySchema.optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
  pageSize: z.coerce.number().int().min(1).max(100).catch(20),
});
export type PeriodListQuery = Partial<z.output<typeof periodListQuerySchema>>;

export type ManualSaleItemView = {
  id: string;
  productId: string | null;
  variantId: string | null;
  productName: string;
  variantLabel: string | null;
  quantity: number;
  unitPriceCents: number;
  totalCents: number;
};

export type ManualSaleView = {
  id: string;
  number: number;
  customer: { kind: 'store' | 'site'; id: string } | null;
  customerName: string | null;
  channel: SaleChannel;
  paymentMethod: ManualPaymentMethod;
  soldOn: string;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  notes: string | null;
  items: ManualSaleItemView[];
  createdAt: string;
};

// ---------------------------------------------------------------------------
// Compras de mercadoria (entrada de peças)
// ---------------------------------------------------------------------------

export const purchaseSchema = z.object({
  supplier: optionalText(100),
  purchasedOn: daySchema,
  items: z
    .array(
      z.object({
        variantId: z.uuid('Escolha a peça'),
        quantity: z
          .number({ error: 'Informe a quantidade' })
          .int('Use um número inteiro')
          .min(1, 'Quantidade mínima: 1')
          .max(9999, 'Quantidade alta demais'),
        unitCostCents: money('o custo'),
      }),
    )
    .min(1, 'Adicione pelo menos uma peça')
    .max(100, 'No máximo 100 itens por compra'),
  extraCents: money('o frete/taxas').default(0),
  notes: optionalText(500),
});

export type PurchaseInput = z.input<typeof purchaseSchema>;
export type PurchaseData = z.output<typeof purchaseSchema>;

export type PurchaseView = {
  id: string;
  supplier: string | null;
  purchasedOn: string;
  extraCents: number;
  totalCents: number;
  notes: string | null;
  items: {
    id: string;
    productId: string;
    variantId: string | null;
    productName: string;
    variantLabel: string | null;
    quantity: number;
    unitCostCents: number;
    totalCents: number;
  }[];
  createdAt: string;
};

// ---------------------------------------------------------------------------
// Despesas
// ---------------------------------------------------------------------------

export const expenseSchema = z.object({
  description: z
    .string({ error: 'Descreva a despesa' })
    .trim()
    .min(2, 'Descreva a despesa')
    .max(100, 'Máximo de 100 caracteres'),
  category: z.enum(EXPENSE_CATEGORIES, { error: 'Escolha o tipo' }),
  amountCents: money('o valor').refine((v) => v > 0, 'O valor precisa ser maior que zero'),
  spentOn: daySchema,
  notes: optionalText(500),
});

export type ExpenseInput = z.input<typeof expenseSchema>;
export type ExpenseData = z.output<typeof expenseSchema>;

export type ExpenseView = {
  id: string;
  description: string;
  category: ExpenseCategory;
  amountCents: number;
  spentOn: string;
  notes: string | null;
  createdAt: string;
};

/** Lista de compras/despesas com a soma do período filtrado. */
export type PeriodPage<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  sumCents: number;
};

// ---------------------------------------------------------------------------
// Relatório de vendas
// ---------------------------------------------------------------------------

export const REPORT_SOURCES = ['all', 'site', 'manual'] as const;
export type ReportSource = (typeof REPORT_SOURCES)[number];
export const REPORT_SOURCE_LABELS: Record<ReportSource, string> = {
  all: 'Tudo',
  site: 'Site',
  manual: 'Fora do site',
};

/** O maior período de um relatório (evita consultas enormes). */
export const MAX_REPORT_DAYS = 3 * 366;

export const salesReportQuerySchema = z
  .object({
    from: daySchema,
    to: daySchema,
    source: z.enum(REPORT_SOURCES).catch('all'),
  })
  .refine((q) => q.to >= q.from, { message: 'O fim precisa ser depois do início', path: ['to'] })
  .refine((q) => (Date.parse(q.to) - Date.parse(q.from)) / 86_400_000 < MAX_REPORT_DAYS, {
    message: 'Escolha um período de até 3 anos',
    path: ['from'],
  });
export type SalesReportQuery = z.input<typeof salesReportQuerySchema>;

export type SalesTotals = {
  /** Quantidade de vendas (pedidos pagos do site + vendas fora do site) */
  salesCount: number;
  /** Peças vendidas */
  itemsCount: number;
  /** Valor das peças, já com desconto */
  productsCents: number;
  /** Entrega/frete cobrado das clientes */
  shippingCents: number;
  /** Tudo o que as clientes pagaram (peças + entrega) */
  revenueCents: number;
  /** Ticket médio: revenueCents / salesCount */
  averageTicketCents: number;
};

export type SalesReport = {
  from: string;
  to: string;
  source: ReportSource;
  totals: SalesTotals;
  /** Mesmo tamanho de período, logo antes (para comparar) */
  previous: SalesTotals & { from: string; to: string };
  bySource: { site: SalesTotals; manual: SalesTotals };
  /** Por dia (períodos até 62 dias) ou por mês */
  series: {
    grouping: 'day' | 'month';
    points: { key: string; siteCents: number; manualCents: number }[];
  };
  topProducts: {
    key: string;
    productId: string | null;
    name: string;
    quantity: number;
    revenueCents: number;
  }[];
  topCustomers: {
    key: string;
    kind: 'site' | 'store' | 'unknown';
    id: string | null;
    name: string;
    salesCount: number;
    totalCents: number;
    lastPurchaseOn: string;
  }[];
  byCategory: { name: string; quantity: number; revenueCents: number }[];
  /** Onde vendeu: "Site" + canais das vendas fora do site */
  byChannel: { key: string; label: string; salesCount: number; totalCents: number }[];
  /** Formas de pagamento das vendas fora do site */
  byPaymentMethod: { method: ManualPaymentMethod; salesCount: number; totalCents: number }[];
  /** Dinheiro: entrou (vendas) e saiu (compras de mercadoria + despesas) */
  cash: {
    inCents: number;
    purchasesCents: number;
    expensesCents: number;
    outCents: number;
    balanceCents: number;
  };
};

// ---------------------------------------------------------------------------
// Histórico de compras de uma cliente (do site ou cadastrada pela vendedora)
// ---------------------------------------------------------------------------

export const customerHistoryQuerySchema = z.object({
  kind: z.enum(['site', 'store'], { error: 'Cliente não encontrada' }),
  id: z.uuid('Cliente não encontrada'),
});
export type CustomerHistoryQuery = z.input<typeof customerHistoryQuerySchema>;

export type CustomerHistory = {
  kind: 'site' | 'store';
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  instagram: string | null;
  salesCount: number;
  totalSpentCents: number;
  averageTicketCents: number;
  firstPurchaseOn: string | null;
  lastPurchaseOn: string | null;
  /** Peças que ela mais compra */
  favoriteProducts: { name: string; quantity: number }[];
  purchases: {
    type: 'site' | 'manual';
    /** Número do pedido (#1001) ou da venda fora do site (nº 12) */
    number: number;
    date: string;
    itemsCount: number;
    totalCents: number;
    /** Pedido do site: situação. Venda fora do site: o canal. */
    detail: string;
  }[];
};

// ---------------------------------------------------------------------------
// Comprovante (pedido do site ou venda fora do site), para enviar à cliente
// ---------------------------------------------------------------------------

export type ReceiptStatus = 'paid' | 'pending' | 'canceled';

export type Receipt = {
  kind: 'order' | 'sale';
  /** "Pedido #1001" ou "Venda nº 3" */
  title: string;
  number: number;
  /** Dia da compra, AAAA-MM-DD (Brasília) */
  date: string;
  status: { tone: ReceiptStatus; label: string };
  /** Dia do pagamento (pedidos do site pagos), AAAA-MM-DD */
  paidOn: string | null;
  /** Ex.: "Pix", "Cartão de crédito"; null quando não se sabe */
  paymentMethod: string | null;
  /** Onde comprou: "Site", "Instagram"... */
  channel: string;
  customer: {
    name: string;
    phone: string | null;
    email: string | null;
    cpfMasked: string | null;
    instagram: string | null;
  } | null;
  /** Endereço de entrega já em linhas (pedidos do site) */
  address: string[] | null;
  items: {
    name: string;
    variantLabel: string | null;
    quantity: number;
    unitPriceCents: number;
    totalCents: number;
  }[];
  subtotalCents: number;
  discountCents: number;
  /** Ex.: "Cupom NATAL10" ou "Desconto" */
  discountLabel: string | null;
  shippingCents: number;
  /** Ex.: "Correios PAC", "Motoboy / Uber", "Entrega" */
  shippingLabel: string | null;
  /** Motoboy com o valor ainda a combinar */
  shippingPending: boolean;
  totalCents: number;
  trackingCode: string | null;
};

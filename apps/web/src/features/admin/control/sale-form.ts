import type {
  CustomerOption,
  ManualPaymentMethod,
  ManualSaleInput,
  PurchaseInput,
  SaleChannel,
} from '@loja/shared';
import { parseMoney } from '../../../lib/money';

// Regras dos formulários de "Registrar venda" e "Registrar compra" (sem React,
// para dar para testar).

/** Uma linha da venda/compra como está na tela (os números ainda são texto). */
export type LineValues = {
  key: string;
  /** Peça do catálogo; null = item livre (só na venda) */
  variantId: string | null;
  name: string;
  variantLabel: string | null;
  /** Estoque no momento em que a peça foi escolhida (só para avisar) */
  stock: number | null;
  quantity: string;
  /** Preço de venda (venda) ou custo (compra), como a pessoa digitou */
  price: string;
};

let nextKey = 0;
export const newKey = () => `linha-${++nextKey}`;

export function catalogLine(data: {
  variantId: string;
  name: string;
  variantLabel: string | null;
  stock: number;
  priceCents: number | null;
}): LineValues {
  return {
    key: newKey(),
    variantId: data.variantId,
    name: data.name,
    variantLabel: data.variantLabel,
    stock: data.stock,
    quantity: '1',
    price: data.priceCents === null ? '' : centsText(data.priceCents),
  };
}

export const freeLine = (): LineValues => ({
  key: newKey(),
  variantId: null,
  name: '',
  variantLabel: null,
  stock: null,
  quantity: '1',
  price: '',
});

const centsText = (cents: number) =>
  `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')}`;

/** "3" -> 3; vazio, zero, negativo ou quebrado -> null */
export function parseQuantity(text: string) {
  const value = Number(text.trim());
  return Number.isInteger(value) && value >= 1 ? value : null;
}

export const lineTotal = (line: LineValues) =>
  (parseQuantity(line.quantity) ?? 0) * (parseMoney(line.price) ?? 0);

export type SaleFormValues = {
  customer: CustomerOption | null;
  channel: SaleChannel | '';
  paymentMethod: ManualPaymentMethod | '';
  soldOn: string;
  lines: LineValues[];
  discount: string;
  shipping: string;
  notes: string;
};

/** Subtotal, desconto, entrega e total, para mostrar enquanto a pessoa preenche. */
export function saleTotals(values: Pick<SaleFormValues, 'lines' | 'discount' | 'shipping'>) {
  const subtotalCents = values.lines.reduce((sum, line) => sum + lineTotal(line), 0);
  const discountCents = parseMoney(values.discount) ?? 0;
  const shippingCents = parseMoney(values.shipping) ?? 0;
  return {
    subtotalCents,
    discountCents,
    shippingCents,
    totalCents: Math.max(subtotalCents - discountCents, 0) + shippingCents,
  };
}

export type LineErrors = Record<string, { name?: string; quantity?: string; price?: string }>;
export type FormErrors = { general?: string; fields: Record<string, string>; lines: LineErrors };

/** Confere as linhas (comum à venda e à compra). */
function checkLines(lines: LineValues[], priceLabel: string, errors: FormErrors) {
  if (lines.length === 0) errors.fields.lines = 'Adicione pelo menos uma peça';
  for (const line of lines) {
    const lineErrors: LineErrors[string] = {};
    if (!line.variantId && line.name.trim().length === 0)
      lineErrors.name = 'Escreva o nome do item';
    if (parseQuantity(line.quantity) === null) lineErrors.quantity = 'Quantidade inválida';
    if (parseMoney(line.price) === null) lineErrors.price = `Informe o ${priceLabel}`;
    if (Object.keys(lineErrors).length > 0) errors.lines[line.key] = lineErrors;
  }
}

const optionalMoney = (text: string) => (text.trim() ? parseMoney(text) : 0);

const hasErrors = (errors: FormErrors) =>
  Object.keys(errors.fields).length > 0 || Object.keys(errors.lines).length > 0;

/** Venda: transforma o formulário no que a API espera, ou devolve os erros. */
export function toSaleInput(
  values: SaleFormValues,
): { input: ManualSaleInput } | { errors: FormErrors } {
  const errors: FormErrors = { fields: {}, lines: {} };
  if (!values.channel) errors.fields.channel = 'Escolha onde a venda aconteceu';
  if (!values.paymentMethod) errors.fields.paymentMethod = 'Escolha a forma de pagamento';
  if (!values.soldOn) errors.fields.soldOn = 'Informe a data';
  checkLines(values.lines, 'preço', errors);
  const discountCents = optionalMoney(values.discount);
  const shippingCents = optionalMoney(values.shipping);
  if (discountCents === null) errors.fields.discount = 'Valor inválido';
  if (shippingCents === null) errors.fields.shipping = 'Valor inválido';
  const { subtotalCents } = saleTotals(values);
  if (discountCents !== null && discountCents > subtotalCents && subtotalCents > 0) {
    errors.fields.discount = 'O desconto não pode ser maior que o valor das peças';
  }
  if (hasErrors(errors)) return { errors: { ...errors, general: 'Confira os campos destacados.' } };

  return {
    input: {
      customer: values.customer ? { kind: values.customer.kind, id: values.customer.id } : null,
      channel: values.channel as SaleChannel,
      paymentMethod: values.paymentMethod as ManualPaymentMethod,
      soldOn: values.soldOn,
      items: values.lines.map((line) => ({
        variantId: line.variantId,
        name: line.variantId ? null : line.name.trim(),
        quantity: parseQuantity(line.quantity)!,
        unitPriceCents: parseMoney(line.price)!,
      })),
      discountCents: discountCents!,
      shippingCents: shippingCents!,
      notes: values.notes.trim() || null,
    },
  };
}

export type PurchaseFormValues = {
  supplier: string;
  purchasedOn: string;
  lines: LineValues[];
  extra: string;
  notes: string;
};

export function purchaseTotal(values: Pick<PurchaseFormValues, 'lines' | 'extra'>) {
  return (
    values.lines.reduce((sum, line) => sum + lineTotal(line), 0) + (parseMoney(values.extra) ?? 0)
  );
}

/** Compra: transforma o formulário no que a API espera, ou devolve os erros. */
export function toPurchaseInput(
  values: PurchaseFormValues,
): { input: PurchaseInput } | { errors: FormErrors } {
  const errors: FormErrors = { fields: {}, lines: {} };
  if (!values.purchasedOn) errors.fields.purchasedOn = 'Informe a data';
  checkLines(values.lines, 'custo', errors);
  const extraCents = optionalMoney(values.extra);
  if (extraCents === null) errors.fields.extra = 'Valor inválido';
  if (hasErrors(errors)) return { errors: { ...errors, general: 'Confira os campos destacados.' } };

  return {
    input: {
      supplier: values.supplier.trim() || null,
      purchasedOn: values.purchasedOn,
      items: values.lines.map((line) => ({
        variantId: line.variantId!,
        quantity: parseQuantity(line.quantity)!,
        unitCostCents: parseMoney(line.price)!,
      })),
      extraCents: extraCents!,
      notes: values.notes.trim() || null,
    },
  };
}

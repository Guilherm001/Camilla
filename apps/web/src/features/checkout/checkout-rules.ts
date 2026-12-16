import { cpfSchema, type Address } from '@loja/shared';
import { ApiRequestError } from '../../api/client';

// Regras do checkout separadas da tela, para poderem ser testadas sozinhas.

/**
 * Qual endereço está escolhido: o que a pessoa marcou; se ela não marcou (ou ele
 * deixou de existir), o padrão; se não houver padrão, o primeiro da lista.
 */
export function pickAddress(addresses: Address[], chosenId: string | null) {
  return (
    addresses.find((a) => a.id === chosenId) ?? addresses.find((a) => a.isDefault) ?? addresses[0]
  );
}

/**
 * Confere o CPF digitado. O CPF é OPCIONAL: em branco segue sem ele (cpf undefined).
 * Preenchido, precisa ser válido. Devolve só os números, ou a mensagem de erro.
 */
export function checkCpf(value: string): { cpf: string | undefined } | { error: string } {
  if (!value.trim()) return { cpf: undefined };
  const parsed = cpfSchema.safeParse(value);
  return parsed.success ? { cpf: parsed.data } : { error: 'CPF inválido' };
}

/** O que a tela faz quando a API recusa o pedido. */
export type CheckoutErrorView = {
  /** Mensagem embaixo do campo CPF */
  cpfError?: string;
  /** Mensagem no topo da página */
  message?: string;
  /** Preço, estoque ou frete mudou: conferir a sacola e o frete de novo */
  refreshCart: boolean;
  /** O endereço escolhido não existe mais: buscar a lista de novo */
  refreshAddresses: boolean;
  /** O cupom deixou de valer (esgotou, expirou...): conferir de novo */
  refreshCoupon?: boolean;
};

export function describeCheckoutError(error: unknown): CheckoutErrorView {
  const view: CheckoutErrorView = { refreshCart: false, refreshAddresses: false };
  if (!(error instanceof ApiRequestError)) {
    return { ...view, message: 'Algo deu errado. Tente novamente.' };
  }
  if (error.fields?.cpf) return { ...view, cpfError: error.fields.cpf[0] };
  if (error.fields?.addressId) {
    return { ...view, message: error.fields.addressId[0], refreshAddresses: true };
  }
  if (error.fields?.shippingOptionId) return { ...view, message: error.fields.shippingOptionId[0] };
  if (error.fields?.couponCode) {
    return { ...view, message: error.fields.couponCode[0], refreshCoupon: true };
  }
  // 409 sem campo = a sacola ou o frete mudou: confere os dois de novo
  return { ...view, message: error.message, refreshCart: error.status === 409 };
}

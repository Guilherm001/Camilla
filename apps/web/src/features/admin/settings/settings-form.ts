import {
  normalizeCity,
  storeSettingsSchema,
  type LocalDeliveryCity,
  type StoreSettings,
  type StoreSettingsInput,
} from '@loja/shared';
import { centsToInput, parseMoney } from '../../../lib/money';

// O formulário trabalha com TEXTO ("199,00"), porque é isso que a pessoa digita.
// Na hora de salvar, convertemos para centavos e conferimos com o mesmo schema da API.

export type SettingsFormValues = {
  freeShippingEnabled: boolean;
  freeShippingFrom: string;
  flatShipping: string;
  localDeliveryEnabled: boolean;
  localDeliveryCities: LocalDeliveryCity[];
};

export type SettingsFormErrors = Partial<Record<keyof SettingsFormValues, string>>;

export function toFormValues(settings: StoreSettings): SettingsFormValues {
  return {
    freeShippingEnabled: settings.freeShippingEnabled,
    freeShippingFrom: centsToInput(settings.freeShippingFromCents),
    flatShipping: centsToInput(settings.flatShippingCents),
    localDeliveryEnabled: settings.localDeliveryEnabled,
    localDeliveryCities: settings.localDeliveryCities,
  };
}

/** Valores do formulário -> corpo da API, ou os erros para mostrar em cada campo. */
export function toSettingsInput(
  values: SettingsFormValues,
): { input: StoreSettingsInput } | { errors: SettingsFormErrors } {
  const errors: SettingsFormErrors = {};
  const freeFrom = parseMoney(values.freeShippingFrom);
  const flat = parseMoney(values.flatShipping);

  if (freeFrom === null || freeFrom <= 0) {
    errors.freeShippingFrom = 'Informe um valor, ex.: 199,00';
  }
  if (flat === null || flat < 0) errors.flatShipping = 'Informe um valor, ex.: 15,00 (ou 0,00)';
  if (values.localDeliveryEnabled && values.localDeliveryCities.length === 0) {
    errors.localDeliveryCities = 'Adicione pelo menos uma cidade atendida';
  }
  if (Object.keys(errors).length > 0) return { errors };

  const input = {
    freeShippingEnabled: values.freeShippingEnabled,
    freeShippingFromCents: freeFrom!,
    flatShippingCents: flat!,
    localDeliveryEnabled: values.localDeliveryEnabled,
    localDeliveryCities: values.localDeliveryCities,
  };
  const parsed = storeSettingsSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!;
    const field = issue.path[0] === 'localDeliveryCities' ? 'localDeliveryCities' : 'flatShipping';
    return { errors: { [field]: issue.message } };
  }
  return { input };
}

/**
 * Acrescenta uma cidade à lista. Devolve a lista nova, ou o motivo de não acrescentar
 * (nome vazio ou cidade que já está na lista, mesmo escrita de outro jeito).
 */
export function addCity(
  cities: LocalDeliveryCity[],
  city: string,
  state: string,
): { cities: LocalDeliveryCity[] } | { error: string } {
  const name = city.trim().replace(/\s+/g, ' ');
  if (name.length < 2) return { error: 'Digite o nome da cidade' };
  if (!state) return { error: 'Escolha o estado' };
  const exists = cities.some(
    (c) => c.state === state && normalizeCity(c.city) === normalizeCity(name),
  );
  if (exists) return { error: 'Essa cidade já está na lista' };
  return { cities: [...cities, { city: name, state: state as LocalDeliveryCity['state'] }] };
}

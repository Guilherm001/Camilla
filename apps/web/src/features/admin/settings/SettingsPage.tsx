import { useState, type FormEvent, type ReactNode } from 'react';
import { BRAZIL_STATES, type StoreSettings } from '@loja/shared';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { CheckboxField } from '../../../components/ui/CheckboxField';
import { PageTitle } from '../../../components/ui/PageTitle';
import { SelectField } from '../../../components/ui/SelectField';
import { PageSpinner } from '../../../components/ui/Spinner';
import { TextField } from '../../../components/ui/TextField';
import { TrashIcon } from '../../../components/ui/icons';
import { useAdminSettings, useSaveSettings } from '../use-admin';
import {
  addCity,
  toFormValues,
  toSettingsInput,
  type SettingsFormErrors,
  type SettingsFormValues,
} from './settings-form';

/** /admin/configuracoes — frete grátis, frete fixo e entrega por motoboy/Uber. */
export function SettingsPage() {
  const settings = useAdminSettings();

  if (settings.isPending) return <PageSpinner />;
  if (settings.isError) {
    return <Alert>Não foi possível carregar as configurações. Tente novamente.</Alert>;
  }
  return <SettingsForm settings={settings.data} />;
}

function SettingsForm({ settings }: { settings: StoreSettings }) {
  const save = useSaveSettings();
  const [values, setValues] = useState<SettingsFormValues>(() => toFormValues(settings));
  const [errors, setErrors] = useState<SettingsFormErrors>({});
  const [newCity, setNewCity] = useState('');
  const [newState, setNewState] = useState('SP');
  const [cityError, setCityError] = useState<string>();

  function change<K extends keyof SettingsFormValues>(key: K, value: SettingsFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    save.reset(); // esconde o "salvo" depois de mexer
  }

  function includeCity() {
    const result = addCity(values.localDeliveryCities, newCity, newState);
    if ('error' in result) {
      setCityError(result.error);
      return;
    }
    change('localDeliveryCities', result.cities);
    setNewCity('');
    setCityError(undefined);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setCityError(undefined);
    const result = toSettingsInput(values);
    if ('errors' in result) {
      setErrors(result.errors);
      return;
    }
    save.mutate(result.input, {
      onSuccess: (saved) => setValues(toFormValues(saved)),
    });
  }

  const serverError = save.error?.message;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <PageTitle title="Configurações · Painel admin" />
      <div>
        <h2 className="text-xl font-bold text-stone-900">Configurações</h2>
        <p className="mt-1 text-sm text-stone-600">
          Valem na hora para as próximas compras. Pedidos já feitos não mudam.
        </p>
      </div>

      <Card title="Frete grátis">
        <CheckboxField
          label="Oferecer frete grátis"
          description="Acima do valor, todas as formas de entrega saem grátis (Correios e motoboy): a loja paga."
          checked={values.freeShippingEnabled}
          onChange={(e) => change('freeShippingEnabled', e.target.checked)}
        />
        {values.freeShippingEnabled && (
          <TextField
            label="A partir de (R$)"
            className="mt-4 sm:max-w-xs"
            inputMode="decimal"
            placeholder="199,00"
            value={values.freeShippingFrom}
            error={errors.freeShippingFrom}
            onChange={(e) => change('freeShippingFrom', e.target.value)}
          />
        )}
      </Card>

      <Card title="Frete fixo">
        <TextField
          label="Valor (R$)"
          className="sm:max-w-xs"
          inputMode="decimal"
          placeholder="15,00"
          hint="Usado só quando o cálculo dos Correios (Melhor Envio) não está ligado."
          value={values.flatShipping}
          error={errors.flatShipping}
          onChange={(e) => change('flatShipping', e.target.value)}
        />
      </Card>

      <Card title="Entrega por motoboy / Uber">
        <CheckboxField
          label="Oferecer entrega por motoboy / Uber"
          description='Aparece como "a combinar" para quem mora nas cidades abaixo. Você informa o valor no pedido, e só então a cliente pode pagar.'
          checked={values.localDeliveryEnabled}
          onChange={(e) => change('localDeliveryEnabled', e.target.checked)}
        />

        {values.localDeliveryEnabled && (
          <div className="mt-4 flex flex-col gap-3">
            <h3 className="text-sm font-bold text-stone-900">Cidades atendidas</h3>
            {values.localDeliveryCities.length === 0 ? (
              <p className="text-sm text-stone-500">Nenhuma cidade ainda.</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {values.localDeliveryCities.map((c) => (
                  <li
                    key={`${c.city}-${c.state}`}
                    className="flex items-center gap-1 rounded-full bg-brand-50 py-1 pr-1 pl-3 text-sm text-stone-800"
                  >
                    {c.city} - {c.state}
                    <button
                      type="button"
                      className="rounded-full p-1.5 text-stone-500 hover:bg-red-50 hover:text-red-700"
                      aria-label={`Remover ${c.city} - ${c.state}`}
                      onClick={() =>
                        change(
                          'localDeliveryCities',
                          values.localDeliveryCities.filter((other) => other !== c),
                        )
                      }
                    >
                      <TrashIcon className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {errors.localDeliveryCities && (
              <p className="text-sm text-red-700">{errors.localDeliveryCities}</p>
            )}

            <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
              <TextField
                label="Cidade"
                className="sm:flex-1"
                placeholder="Ex.: Santo André"
                value={newCity}
                error={cityError}
                onChange={(e) => {
                  setNewCity(e.target.value);
                  setCityError(undefined);
                }}
                onKeyDown={(e) => {
                  // Enter adiciona a cidade em vez de salvar o formulário inteiro
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    includeCity();
                  }
                }}
              />
              <SelectField
                label="Estado"
                className="sm:w-28"
                options={BRAZIL_STATES}
                placeholder={null}
                value={newState}
                onChange={(e) => setNewState(e.target.value)}
              />
              <Button variant="secondary" className="sm:mt-7" onClick={includeCity}>
                Adicionar cidade
              </Button>
            </div>
          </div>
        )}
      </Card>

      {serverError && <Alert>{serverError}</Alert>}
      {save.isSuccess && <Alert variant="success">Configurações salvas.</Alert>}

      <div className="flex justify-end">
        <Button type="submit" isLoading={save.isPending}>
          Salvar configurações
        </Button>
      </div>
    </form>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-brand-100 bg-white p-5 sm:p-6">
      <h2 className="mb-4 font-bold text-stone-900">{title}</h2>
      {children}
    </section>
  );
}

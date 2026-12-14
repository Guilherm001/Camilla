import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { BRAZIL_STATES, addressSchema, type Address } from '@loja/shared';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { SelectField } from '../../components/ui/SelectField';
import { TextField } from '../../components/ui/TextField';
import { showServerErrors } from '../../lib/form-errors';
import { formatCep } from '../../lib/format';
import { useSaveAddress } from './use-account';
import { lookupCep } from './via-cep';

type CepStatus = 'idle' | 'loading' | 'not-found' | 'error';

type AddressFormProps = {
  address?: Address; // se vier, é edição; senão, novo endereço
  /** Recebe o endereço salvo (o checkout usa para já deixá-lo escolhido). */
  onDone: (address: Address) => void;
  onCancel: () => void;
};

export function AddressForm({ address, onDone, onCancel }: AddressFormProps) {
  const saveAddress = useSaveAddress();
  const [cepStatus, setCepStatus] = useState<CepStatus>('idle');
  const lastCep = useRef(address?.cep ?? '');
  const pendingLookup = useRef<AbortController | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(addressSchema),
    mode: 'onTouched',
    defaultValues: address
      ? {
          ...address,
          cep: formatCep(address.cep),
          label: address.label ?? '',
          complement: address.complement ?? '',
        }
      : { label: '', cep: '', street: '', number: '', complement: '', district: '', city: '' },
  });

  /** Quando o CEP fica completo, busca no ViaCEP e preenche o resto. */
  async function fillFromCep(cep: string) {
    if (cep.length !== 8 || cep === lastCep.current) return;
    lastCep.current = cep;

    pendingLookup.current?.abort(); // cancela uma busca anterior que ainda não terminou
    const controller = new AbortController();
    pendingLookup.current = controller;

    setCepStatus('loading');
    const result = await lookupCep(cep, controller.signal);
    if (controller.signal.aborted) return;

    if (result.status === 'found') {
      const options = { shouldValidate: true, shouldDirty: true };
      // Alguns CEPs (cidades pequenas) não têm rua/bairro: aí a pessoa preenche
      if (result.street) setValue('street', result.street, options);
      if (result.district) setValue('district', result.district, options);
      setValue('city', result.city, options);
      setValue('state', result.state as Address['state'], options);
      setCepStatus('idle');
      setFocus(result.street ? 'number' : 'street');
    } else if (result.status === 'not-found') {
      setCepStatus('not-found');
      setError('cep', { message: 'CEP não encontrado. Confira o número.' });
    } else {
      setCepStatus('error');
    }
  }

  const onSubmit = handleSubmit(async (data) => {
    try {
      const saved = await saveAddress.mutateAsync({ ...data, id: address?.id });
      onDone(saved);
    } catch (error) {
      showServerErrors(error, setError);
    }
  });

  const cepField = register('cep');

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {errors.root?.server && <Alert>{errors.root.server.message}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="CEP"
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="00000-000"
          error={errors.cep?.message}
          hint={cepStatus === 'loading' ? 'Buscando endereço…' : 'Preenchemos o resto para você.'}
          {...cepField}
          onChange={(event) => {
            event.target.value = formatCep(event.target.value);
            void fillFromCep(event.target.value.replace(/\D/g, ''));
            return cepField.onChange(event);
          }}
        />
        <TextField
          label="Nome do endereço (opcional)"
          placeholder="Casa, Trabalho…"
          error={errors.label?.message}
          {...register('label')}
        />
      </div>

      {cepStatus === 'error' && (
        <Alert variant="info">
          Não conseguimos buscar o CEP agora. Preencha o endereço manualmente.
        </Alert>
      )}

      <TextField
        label="Rua"
        autoComplete="address-line1"
        error={errors.street?.message}
        {...register('street')}
      />

      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-4">
        <TextField label="Número" error={errors.number?.message} {...register('number')} />
        <TextField
          label="Complemento"
          placeholder="Apto, bloco…"
          autoComplete="address-line2"
          error={errors.complement?.message}
          {...register('complement')}
        />
      </div>

      <TextField label="Bairro" error={errors.district?.message} {...register('district')} />

      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-4">
        <TextField
          label="Cidade"
          autoComplete="address-level2"
          error={errors.city?.message}
          {...register('city')}
        />
        <SelectField
          label="Estado"
          options={BRAZIL_STATES}
          placeholder="UF"
          autoComplete="address-level1"
          error={errors.state?.message}
          {...register('state')}
        />
      </div>

      {address?.isDefault ? (
        <p className="text-sm text-stone-500">Este é o seu endereço padrão.</p>
      ) : (
        <label className="flex items-center gap-3 text-sm text-stone-700">
          <input
            type="checkbox"
            className="size-5 rounded accent-brand-600"
            {...register('isDefault')}
          />
          Usar como endereço padrão
        </label>
      )}

      <div className="mt-2 flex flex-col-reverse gap-3 sm:flex-row">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" isLoading={isSubmitting}>
          {address ? 'Salvar endereço' : 'Adicionar endereço'}
        </Button>
      </div>
    </form>
  );
}

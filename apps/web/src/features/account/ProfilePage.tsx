import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router';
import { updateProfileSchema, type PublicUser } from '@loja/shared';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { PageTitle } from '../../components/ui/PageTitle';
import { TextField } from '../../components/ui/TextField';
import { showServerErrors } from '../../lib/form-errors';
import { formatCpf, formatPhone } from '../../lib/format';
import { useSession } from '../auth/use-session';
import { Section } from './AccountLayout';
import { useUpdateProfile } from './use-account';

export function ProfilePage() {
  const { user } = useSession();
  if (!user) return null; // a rota é protegida: na prática sempre há usuário
  return <ProfileForm user={user} />;
}

/** Converte os dados da API para o formato dos campos (com máscara, vazio em vez de null). */
function toFormValues(user: PublicUser) {
  return {
    name: user.name,
    phone: formatPhone(user.phone ?? ''),
    cpf: user.cpf ? formatCpf(user.cpf) : '',
    birthDate: user.birthDate ?? '',
  };
}

function ProfileForm({ user }: { user: PublicUser }) {
  const updateProfile = useUpdateProfile();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: toFormValues(user),
    mode: 'onTouched',
  });

  const onSubmit = handleSubmit(async (data) => {
    try {
      const saved = await updateProfile.mutateAsync(data);
      reset(toFormValues(saved)); // o formulário passa a considerar estes como os valores "salvos"
    } catch (error) {
      showServerErrors(error, setError);
    }
  });

  const phoneField = register('phone');
  const cpfField = register('cpf');
  const showSuccess = updateProfile.isSuccess && !isDirty;

  return (
    <Section title="Meus dados" description="Mantenha seus dados atualizados para suas compras.">
      <PageTitle title="Meus dados" />
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {errors.root?.server && <Alert>{errors.root.server.message}</Alert>}
        {showSuccess && <Alert variant="success">Dados salvos com sucesso!</Alert>}

        <TextField
          label="Nome completo"
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-stone-700">E-mail</span>
          <p className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-50 px-4 py-3 text-stone-700">
            {user.email}
            <Link
              to="/minha-conta/seguranca"
              className="text-sm font-semibold text-brand-700 hover:underline"
            >
              Alterar
            </Link>
          </p>
        </div>

        <TextField
          label="Celular"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          error={errors.phone?.message}
          {...phoneField}
          onChange={(event) => {
            event.target.value = formatPhone(event.target.value);
            return phoneField.onChange(event);
          }}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="CPF (opcional)"
            inputMode="numeric"
            placeholder="000.000.000-00"
            hint="Vamos pedir só na hora de finalizar uma compra."
            error={errors.cpf?.message}
            {...cpfField}
            onChange={(event) => {
              event.target.value = formatCpf(event.target.value);
              return cpfField.onChange(event);
            }}
          />
          <TextField
            label="Data de nascimento (opcional)"
            type="date"
            max={new Date().toISOString().slice(0, 10)}
            error={errors.birthDate?.message}
            {...register('birthDate')}
          />
        </div>

        <Button
          type="submit"
          isLoading={isSubmitting}
          disabled={!isDirty}
          className="mt-2 sm:self-start"
        >
          Salvar alterações
        </Button>
      </form>
    </Section>
  );
}

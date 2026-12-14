import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useSearchParams } from 'react-router';
import { z } from 'zod';
import { registerSchema } from '@loja/shared';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { PageTitle } from '../../components/ui/PageTitle';
import { TextField } from '../../components/ui/TextField';
import { showServerErrors } from '../../lib/form-errors';
import { formatPhone } from '../../lib/format';
import { AuthCard } from './AuthCard';
import { useRegister } from './use-session';

// O schema da API + um campo que só existe na tela: "confirmar senha".
const registerFormSchema = registerSchema
  .extend({ confirmPassword: z.string() })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'As senhas não são iguais',
    path: ['confirmPassword'],
  });

export function RegisterPage() {
  const registerUser = useRegister();
  const [searchParams] = useSearchParams();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerFormSchema),
    mode: 'onTouched', // valida cada campo quando a pessoa sai dele
  });

  const onSubmit = handleSubmit(async ({ confirmPassword: _, ...data }) => {
    try {
      await registerUser.mutateAsync(data);
    } catch (error) {
      showServerErrors(error, setError);
    }
  });

  // Máscara do telefone: formata enquanto digita, sem perder a integração com o form
  const phoneField = register('phone');

  const redirect = searchParams.get('redirect');
  const loginLink = redirect ? `/entrar?redirect=${encodeURIComponent(redirect)}` : '/entrar';

  return (
    <AuthCard
      title="Criar conta"
      subtitle="Leva menos de um minuto."
      footer={
        <>
          Já tem conta?{' '}
          <Link to={loginLink} className="font-semibold text-brand-700 hover:underline">
            Entrar
          </Link>
        </>
      }
    >
      <PageTitle title="Criar conta" />
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {errors.root?.server && <Alert>{errors.root.server.message}</Alert>}

        <TextField
          label="Nome completo"
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />
        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Celular"
          type="tel"
          autoComplete="tel-national"
          inputMode="tel"
          placeholder="(11) 98765-4321"
          error={errors.phone?.message}
          {...phoneField}
          onChange={(event) => {
            event.target.value = formatPhone(event.target.value);
            return phoneField.onChange(event);
          }}
        />
        <TextField
          label="Senha"
          type="password"
          autoComplete="new-password"
          hint="Mínimo de 8 caracteres, com letras e números."
          error={errors.password?.message}
          {...register('password')}
        />
        <TextField
          label="Confirmar senha"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <p className="text-xs leading-relaxed text-stone-500">
          Usamos seus dados apenas para criar sua conta, processar pedidos e falar com você sobre
          eles. Saiba mais na nossa{' '}
          <Link to="/privacidade" className="text-brand-700 underline">
            Política de privacidade
          </Link>
          .
        </p>

        <Button type="submit" isLoading={isSubmitting} className="w-full">
          Criar conta
        </Button>
      </form>
    </AuthCard>
  );
}

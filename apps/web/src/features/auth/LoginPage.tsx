import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useSearchParams } from 'react-router';
import { loginSchema } from '@loja/shared';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { PageTitle } from '../../components/ui/PageTitle';
import { TextField } from '../../components/ui/TextField';
import { showServerErrors } from '../../lib/form-errors';
import { AuthCard } from './AuthCard';
import { useAuthOptions, useLogin } from './use-session';

export function LoginPage() {
  const login = useLogin();
  const authOptions = useAuthOptions();
  const [searchParams] = useSearchParams();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    // O MESMO schema que a API usa (vem do packages/shared)
    resolver: zodResolver(loginSchema),
  });

  // Depois do login, o <GuestOnly> percebe que há sessão e redireciona sozinho.
  const onSubmit = handleSubmit(async (data) => {
    try {
      await login.mutateAsync(data);
    } catch (error) {
      showServerErrors(error, setError);
    }
  });

  const redirect = searchParams.get('redirect');
  const registerLink = redirect
    ? `/cadastro?redirect=${encodeURIComponent(redirect)}`
    : '/cadastro';

  return (
    <AuthCard
      title="Entrar"
      subtitle="Que bom te ver de novo!"
      footer={
        <>
          Ainda não tem conta?{' '}
          <Link to={registerLink} className="font-semibold text-brand-700 hover:underline">
            Criar conta
          </Link>
        </>
      }
    >
      <PageTitle title="Entrar" />
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {errors.root?.server && <Alert>{errors.root.server.message}</Alert>}

        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Senha"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        {/* Some enquanto a loja não tiver como enviar o e-mail com o link */}
        {authOptions.data?.passwordReset && (
          <Link
            to="/esqueci-senha"
            className="-mt-2 self-end text-sm font-semibold text-brand-700 hover:underline"
          >
            Esqueci minha senha
          </Link>
        )}

        <Button type="submit" isLoading={isSubmitting} className="mt-2 w-full">
          Entrar
        </Button>
      </form>
    </AuthCard>
  );
}

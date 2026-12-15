import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router';
import { passwordSchema } from '@loja/shared';
import { z } from 'zod';
import { Alert } from '../../components/ui/Alert';
import { Button, ButtonLink } from '../../components/ui/Button';
import { PageTitle } from '../../components/ui/PageTitle';
import { TextField } from '../../components/ui/TextField';
import { showServerErrors } from '../../lib/form-errors';
import { AuthCard } from './AuthCard';
import { useResetPassword } from './use-session';

// No formulário só há a senha; o código do link vai junto no envio
const formSchema = z.object({ password: passwordSchema });

const askNewLink = (
  <Link to="/esqueci-senha" className="font-semibold text-brand-700 hover:underline">
    Pedir um link novo
  </Link>
);

/**
 * /redefinir-senha#CODIGO — aberta pelo link do e-mail. O código vem depois do "#",
 * parte do endereço que não vai para o servidor (não fica nos registros de acesso).
 */
export function ResetPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  // Guarda o código e tira do endereço, para ele não ficar no histórico nem num print
  const [token] = useState(() => {
    const code = location.hash.replace(/^#/, '');
    return /^[\w-]{20,100}$/.test(code) ? code : '';
  });
  useEffect(() => {
    if (location.hash) navigate({ pathname: location.pathname, hash: '' }, { replace: true });
  }, [location.hash, location.pathname, navigate]);

  const resetPassword = useResetPassword();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(formSchema) });

  const onSubmit = handleSubmit(async ({ password }) => {
    try {
      await resetPassword.mutateAsync({ token, password });
    } catch (error) {
      showServerErrors(error, setError);
    }
  });

  if (!token) {
    return (
      <AuthCard
        title="Link incompleto"
        subtitle="Não encontramos o código do link."
        footer={askNewLink}
      >
        <PageTitle title="Criar nova senha" />
        <p className="text-sm text-stone-700">
          Abra o link direto do e-mail que enviamos. Se ele não funcionar, peça um novo.
        </p>
      </AuthCard>
    );
  }

  if (resetPassword.isSuccess) {
    return (
      <AuthCard
        title="Senha nova salva!"
        subtitle="Pronto, você já entrou na sua conta."
        footer={
          <Link to="/" className="font-semibold text-brand-700 hover:underline">
            Voltar para a loja
          </Link>
        }
      >
        <PageTitle title="Criar nova senha" />
        <Alert variant="success">
          Por segurança, a sua conta foi desconectada dos outros aparelhos. Neles, entre de novo com
          a senha nova.
        </Alert>
        <ButtonLink to="/minha-conta" className="mt-6 w-full">
          Ir para minha conta
        </ButtonLink>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Criar nova senha"
      subtitle="Escolha a senha nova da sua conta."
      footer={askNewLink}
    >
      <PageTitle title="Criar nova senha" />
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {errors.root?.server && <Alert>{errors.root.server.message}</Alert>}
        <TextField
          label="Nova senha"
          type="password"
          autoComplete="new-password"
          hint="Mínimo de 8 caracteres, com letras e números."
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" isLoading={isSubmitting} className="mt-2 w-full">
          Salvar senha nova
        </Button>
      </form>
    </AuthCard>
  );
}

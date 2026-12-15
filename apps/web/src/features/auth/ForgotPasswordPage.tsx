import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router';
import { forgotPasswordSchema } from '@loja/shared';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { PageTitle } from '../../components/ui/PageTitle';
import { PageSpinner } from '../../components/ui/Spinner';
import { TextField } from '../../components/ui/TextField';
import { showServerErrors } from '../../lib/form-errors';
import { WHATSAPP_DISPLAY, generalMessage, whatsappUrl } from '../whatsapp/whatsapp';
import { AuthCard } from './AuthCard';
import { useAuthOptions, useForgotPassword } from './use-session';

const backToLogin = (
  <>
    Lembrou a senha?{' '}
    <Link to="/entrar" className="font-semibold text-brand-700 hover:underline">
      Entrar
    </Link>
  </>
);

/** /esqueci-senha — pede o link para criar uma senha nova. */
export function ForgotPasswordPage() {
  const options = useAuthOptions();
  const forgot = useForgotPassword();
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(forgotPasswordSchema) });

  const onSubmit = handleSubmit(async (data) => {
    try {
      await forgot.mutateAsync(data);
    } catch (error) {
      showServerErrors(error, setError);
    }
  });

  if (options.isPending) return <PageSpinner />;

  // A loja ainda não envia e-mails: o caminho é falar com ela
  if (!options.data?.passwordReset) {
    return (
      <AuthCard
        title="Esqueci minha senha"
        subtitle="Vamos te ajudar a entrar de novo."
        footer={backToLogin}
      >
        <PageTitle title="Esqueci minha senha" />
        <Alert variant="info">
          No momento, a troca de senha é feita pelo nosso atendimento. Chame a gente no WhatsApp{' '}
          <a
            href={whatsappUrl(generalMessage())}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline"
          >
            {WHATSAPP_DISPLAY}
          </a>
          .
        </Alert>
      </AuthCard>
    );
  }

  if (forgot.isSuccess) {
    return (
      <AuthCard title="Confira o seu e-mail" subtitle="Quase lá!" footer={backToLogin}>
        <PageTitle title="Esqueci minha senha" />
        <div className="flex flex-col gap-3 text-sm text-stone-700">
          <p>
            Se existir uma conta com o e-mail{' '}
            <span className="font-semibold break-all text-stone-900">{getValues('email')}</span>,
            enviamos um link para você criar uma senha nova.
          </p>
          <p>O link vale por 1 hora. Não achou? Olhe também a caixa de spam ou lixo eletrônico.</p>
        </div>
        <Button variant="secondary" className="mt-6 w-full" onClick={() => forgot.reset()}>
          Usar outro e-mail
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Esqueci minha senha"
      subtitle="Informe o e-mail da sua conta e enviaremos um link para você criar uma senha nova."
      footer={backToLogin}
    >
      <PageTitle title="Esqueci minha senha" />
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
        <Button type="submit" isLoading={isSubmitting} className="mt-2 w-full">
          Enviar link
        </Button>
      </form>
    </AuthCard>
  );
}

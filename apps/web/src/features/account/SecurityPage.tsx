import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { changeEmailSchema, changePasswordSchema, deleteAccountSchema } from '@loja/shared';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { PageTitle } from '../../components/ui/PageTitle';
import { TextField } from '../../components/ui/TextField';
import { showServerErrors } from '../../lib/form-errors';
import { sessionQueryKey, useSession } from '../auth/use-session';
import { Section } from './AccountLayout';
import { useChangeEmail, useChangePassword, useDeleteAccount } from './use-account';

export function SecurityPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Segurança" />
      <ChangeEmailForm />
      <ChangePasswordForm />
      <DeleteAccountSection />
    </div>
  );
}

function ChangeEmailForm() {
  const { user } = useSession();
  const changeEmail = useChangeEmail();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(changeEmailSchema) });

  const onSubmit = handleSubmit(async (data) => {
    try {
      await changeEmail.mutateAsync(data);
      reset({ email: '', currentPassword: '' });
    } catch (error) {
      showServerErrors(error, setError);
    }
  });

  return (
    <Section title="Alterar e-mail" description={`Seu e-mail atual é ${user?.email ?? ''}.`}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {errors.root?.server && <Alert>{errors.root.server.message}</Alert>}
        {changeEmail.isSuccess && <Alert variant="success">E-mail alterado com sucesso!</Alert>}
        <TextField
          label="Novo e-mail"
          type="email"
          inputMode="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Senha atual"
          type="password"
          autoComplete="current-password"
          hint="Para sua segurança, confirme que é você."
          error={errors.currentPassword?.message}
          {...register('currentPassword')}
        />
        <Button type="submit" isLoading={isSubmitting} className="sm:self-start">
          Alterar e-mail
        </Button>
      </form>
    </Section>
  );
}

function ChangePasswordForm() {
  const changePassword = useChangePassword();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(changePasswordSchema) });

  const onSubmit = handleSubmit(async (data) => {
    try {
      await changePassword.mutateAsync(data);
      reset({ currentPassword: '', newPassword: '' });
    } catch (error) {
      showServerErrors(error, setError);
    }
  });

  return (
    <Section
      title="Alterar senha"
      description="Ao trocar a senha, sua conta é desconectada de todos os outros aparelhos."
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {errors.root?.server && <Alert>{errors.root.server.message}</Alert>}
        {changePassword.isSuccess && <Alert variant="success">Senha alterada com sucesso!</Alert>}
        <TextField
          label="Senha atual"
          type="password"
          autoComplete="current-password"
          error={errors.currentPassword?.message}
          {...register('currentPassword')}
        />
        <TextField
          label="Nova senha"
          type="password"
          autoComplete="new-password"
          hint="Mínimo de 8 caracteres, com letras e números."
          error={errors.newPassword?.message}
          {...register('newPassword')}
        />
        <Button type="submit" isLoading={isSubmitting} className="sm:self-start">
          Alterar senha
        </Button>
      </form>
    </Section>
  );
}

function DeleteAccountSection() {
  const deleteAccount = useDeleteAccount();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [confirmed, setConfirmed] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(deleteAccountSchema) });

  const onSubmit = handleSubmit(async (data) => {
    try {
      await deleteAccount.mutateAsync(data);
      // Vai para o início avisando que deu certo, e só então limpa a sessão
      // (senão a guarda de rota mandaria para a tela de login).
      navigate('/', { replace: true, state: { accountDeleted: true } });
      queryClient.clear();
      queryClient.setQueryData(sessionQueryKey, null);
    } catch (error) {
      showServerErrors(error, setError);
    }
  });

  return (
    <section className="rounded-2xl border border-red-200 bg-white p-5 sm:p-6">
      <h2 className="text-lg font-bold text-red-800">Excluir minha conta</h2>
      <p className="mt-1 text-sm text-stone-600">
        Seus dados pessoais e endereços serão apagados e você não conseguirá mais entrar com esta
        conta. Esta ação não pode ser desfeita.
      </p>
      <p className="mt-2 text-sm text-stone-600">
        Os pedidos já feitos continuam registrados (com nome, CPF e endereço da compra), porque a
        lei exige que a loja guarde os documentos fiscais.
      </p>

      <form onSubmit={onSubmit} noValidate className="mt-5 flex flex-col gap-4">
        {errors.root?.server && <Alert>{errors.root.server.message}</Alert>}
        <TextField
          label="Senha atual"
          type="password"
          autoComplete="current-password"
          error={errors.currentPassword?.message}
          {...register('currentPassword')}
        />
        <label className="flex items-start gap-3 text-sm text-stone-700">
          <input
            type="checkbox"
            className="mt-0.5 size-5 shrink-0 accent-red-700"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
          />
          Entendo que minha conta será excluída permanentemente.
        </label>
        <Button
          type="submit"
          isLoading={isSubmitting}
          disabled={!confirmed}
          variant="danger"
          className="sm:self-start"
        >
          Excluir minha conta
        </Button>
      </form>
    </section>
  );
}

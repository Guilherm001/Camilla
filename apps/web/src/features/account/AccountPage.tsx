import { Alert } from '../../components/ui/Alert';
import { PageTitle } from '../../components/ui/PageTitle';
import { formatPhone } from '../../lib/format';
import { useSession } from '../auth/use-session';

export function AccountPage() {
  // A rota é protegida por <RequireAuth>, então aqui sempre há usuário.
  const { user } = useSession();
  if (!user) return null;

  const data = [
    { label: 'Nome', value: user.name },
    { label: 'E-mail', value: user.email },
    { label: 'Celular', value: user.phone ? formatPhone(user.phone) : '—' },
    { label: 'Cliente desde', value: new Date(user.createdAt).toLocaleDateString('pt-BR') },
  ];

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10">
      <PageTitle title="Minha conta" />
      <h1 className="text-2xl font-bold text-stone-900">Olá, {user.name.split(' ')[0]}!</h1>
      <p className="mt-1 text-stone-600">Estes são os dados da sua conta.</p>

      <dl className="mt-6 divide-y divide-brand-100 rounded-2xl border border-brand-100 bg-white">
        {data.map(({ label, value }) => (
          <div key={label} className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:gap-4">
            <dt className="text-sm font-semibold text-stone-500 sm:w-40">{label}</dt>
            <dd className="text-stone-900">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-6">
        <Alert variant="info">
          Em breve você poderá editar seus dados, cadastrar endereços de entrega e excluir sua conta
          por aqui.
        </Alert>
      </div>
    </div>
  );
}

import { useLocation } from 'react-router';
import { Alert } from '../../components/ui/Alert';
import { ButtonLink } from '../../components/ui/Button';
import { HeartIcon, ShieldIcon, SparkleIcon } from '../../components/ui/icons';
import { PageTitle } from '../../components/ui/PageTitle';
import { useSession } from '../auth/use-session';

const highlights = [
  {
    icon: SparkleIcon,
    title: 'Peças exclusivas',
    text: 'Colares, brincos, pulseiras e anéis escolhidos a dedo.',
  },
  {
    icon: ShieldIcon,
    title: 'Compra segura',
    text: 'Seus dados protegidos e usados só para o seu pedido.',
  },
  {
    icon: HeartIcon,
    title: 'Feito com carinho',
    text: 'Atendimento próximo, do jeitinho que você merece.',
  },
];

export function HomePage() {
  const { user } = useSession();
  const location = useLocation();
  const accountDeleted = (location.state as { accountDeleted?: boolean } | null)?.accountDeleted;

  return (
    <>
      <PageTitle />
      {accountDeleted && (
        <div className="mx-auto w-full max-w-6xl px-4 pt-6">
          <Alert variant="success">
            Sua conta foi excluída e seus dados pessoais foram apagados. Sentiremos sua falta!
          </Alert>
        </div>
      )}
      {/* Destaque principal */}
      <section className="bg-linear-to-b from-brand-50 via-brand-50 to-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center px-4 py-16 text-center sm:py-24">
          <p className="font-script text-4xl text-brand-500 sm:text-5xl">Brilhe todos os dias</p>
          <h1 className="mt-4 max-w-2xl text-3xl font-extrabold tracking-tight text-stone-900 sm:text-5xl">
            Acessórios exclusivos para completar o seu estilo
          </h1>
          <p className="mt-4 max-w-xl text-base text-stone-600 sm:text-lg">
            Nossa vitrine está quase pronta. Crie sua conta e seja a primeira a conhecer as
            novidades.
          </p>
          <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            {user ? (
              <ButtonLink to="/minha-conta">Ver minha conta</ButtonLink>
            ) : (
              <>
                <ButtonLink to="/cadastro">Criar minha conta</ButtonLink>
                <ButtonLink to="/entrar" variant="secondary">
                  Já tenho conta
                </ButtonLink>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Diferenciais */}
      <section className="mx-auto grid w-full max-w-6xl gap-4 px-4 sm:grid-cols-3">
        {highlights.map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-2xl border border-brand-100 bg-white p-6">
            <span className="inline-flex rounded-full bg-brand-50 p-3 text-brand-600">
              <Icon />
            </span>
            <h2 className="mt-4 font-bold text-stone-900">{title}</h2>
            <p className="mt-1 text-sm text-stone-600">{text}</p>
          </div>
        ))}
      </section>
    </>
  );
}

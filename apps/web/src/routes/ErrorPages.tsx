import { isRouteErrorResponse, useRouteError } from 'react-router';
import { ButtonLink } from '../components/ui/Button';
import { PageTitle } from '../components/ui/PageTitle';

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center">
      <PageTitle title={title} />
      <p className="font-script text-5xl text-brand-500">Ops!</p>
      <h1 className="text-2xl font-bold text-stone-900">{title}</h1>
      <p className="max-w-md text-stone-600">{text}</p>
      <ButtonLink to="/" className="mt-2">
        Voltar para o início
      </ButtonLink>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <Message
      title="Página não encontrada"
      text="O endereço que você tentou acessar não existe ou mudou de lugar."
    />
  );
}

/** Mostrada se acontecer um erro inesperado ao renderizar alguma página. */
export function ErrorPage() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;
  console.error(error);
  return (
    <div className="flex min-h-dvh flex-col">
      <Message
        title="Algo deu errado"
        text="Tivemos um problema ao mostrar esta página. Tente recarregar em alguns instantes."
      />
    </div>
  );
}

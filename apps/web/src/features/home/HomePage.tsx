import { Link, useLocation } from 'react-router';
import { Alert } from '../../components/ui/Alert';
import { ButtonLink } from '../../components/ui/Button';
import { HeartIcon, ShieldIcon, SparkleIcon, WhatsAppIcon } from '../../components/ui/icons';
import { PageTitle } from '../../components/ui/PageTitle';
import { ProductGrid, ProductGridSkeleton } from '../catalog/components/ProductGrid';
import { useCategories, useHome, useProducts } from '../catalog/use-catalog';
import { generalMessage, whatsappUrl } from '../whatsapp/whatsapp';
import { HighlightsRow } from './HighlightsRow';
import { HomeBannerView } from './HomeBannerView';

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
  const categories = useCategories();
  const newest = useProducts({ sort: 'newest', pageSize: 8 });
  const home = useHome();
  const location = useLocation();
  // Loja ainda sem peças na vitrine: no lugar da grade vazia, um aviso simpático
  const noProducts = newest.isSuccess && newest.data.items.length === 0;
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
      {/* Topo: o banner da loja (se estiver ligado no painel) ou o destaque padrão */}
      {home.isPending ? (
        <div
          className="mx-auto w-full max-w-6xl px-4 pt-4 pb-10 sm:pt-6 sm:pb-14"
          aria-hidden="true"
        >
          <div className="aspect-[4/3] w-full animate-pulse rounded-3xl bg-brand-50 sm:aspect-[21/9]" />
        </div>
      ) : home.data?.banner ? (
        <HomeBannerView banner={home.data.banner} />
      ) : (
        <DefaultHero />
      )}

      {/* Categorias */}
      {categories.data && categories.data.length > 0 && (
        <section className="mx-auto w-full max-w-6xl px-4" aria-labelledby="titulo-categorias">
          <h2 id="titulo-categorias" className="text-xl font-bold text-stone-900 sm:text-2xl">
            Categorias
          </h2>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {categories.data.map((category) => (
              <li key={category.id}>
                <Link
                  to={`/produtos?categoria=${category.slug}`}
                  className="flex flex-col rounded-2xl border border-brand-100 bg-white px-4 py-5 text-center transition-colors hover:border-brand-300 hover:bg-brand-50"
                >
                  <span className="font-script text-3xl text-brand-600">{category.name}</span>
                  <span className="mt-1 text-xs text-stone-500">
                    {category.productCount === 1 ? '1 peça' : `${category.productCount} peças`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Destaques (ou mais vendidos): some se não houver nenhum */}
      {home.data && <HighlightsRow highlights={home.data.highlights} />}

      {/* Novidades */}
      <section className="mx-auto mt-12 w-full max-w-6xl px-4" aria-labelledby="titulo-novidades">
        <div className="flex items-end justify-between gap-4">
          <h2 id="titulo-novidades" className="text-xl font-bold text-stone-900 sm:text-2xl">
            Novidades
          </h2>
          {!noProducts && (
            <Link to="/produtos" className="text-sm font-semibold text-brand-700 hover:underline">
              Ver tudo
            </Link>
          )}
        </div>
        <div className="mt-4">
          {newest.isPending ? (
            <ProductGridSkeleton count={4} />
          ) : newest.isError ? (
            <Alert>Não foi possível carregar os produtos. Tente novamente.</Alert>
          ) : noProducts ? (
            <ComingSoon />
          ) : (
            <ProductGrid products={newest.data.items} />
          )}
        </div>
      </section>

      {/* Diferenciais */}
      <section className="mx-auto my-12 grid w-full max-w-6xl gap-4 px-4 sm:grid-cols-3">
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

/** Enquanto não há peças na vitrine: convite para falar com a loja. */
function ComingSoon() {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-brand-100 bg-brand-50 px-6 py-12 text-center">
      <SparkleIcon className="size-8 text-brand-500" />
      <p className="mt-3 font-script text-4xl text-brand-600">Novidades a caminho</p>
      <p className="mt-2 max-w-md text-sm text-stone-600">
        Estamos preparando as peças da vitrine com muito carinho. Enquanto isso, chame a gente no
        WhatsApp para ver o que já está disponível.
      </p>
      <a
        href={whatsappUrl(generalMessage())}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-brand-600 px-6 text-sm font-semibold text-white hover:bg-brand-700"
      >
        <WhatsAppIcon className="size-5" />
        Falar no WhatsApp
        <span className="sr-only"> (abre em outra aba)</span>
      </a>
    </div>
  );
}

/** Destaque padrão do topo, quando a loja não ligou um banner. */
function DefaultHero() {
  return (
    <section className="bg-linear-to-b from-brand-50 via-brand-50 to-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center px-4 py-16 text-center sm:py-24">
        <p className="font-script text-4xl text-brand-500 sm:text-5xl">Brilhe todos os dias</p>
        <h1 className="mt-4 max-w-2xl text-3xl font-extrabold tracking-tight text-stone-900 sm:text-5xl">
          Acessórios exclusivos para completar o seu estilo
        </h1>
        <p className="mt-4 max-w-xl text-base text-stone-600 sm:text-lg">
          Colares, brincos, pulseiras e anéis para todos os momentos. Escolha a cor, o tamanho e o
          modelo que combinam com você.
        </p>
        <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <ButtonLink to="/produtos">Ver a coleção</ButtonLink>
          <ButtonLink to="/produtos?ordem=price_asc" variant="secondary">
            Menores preços
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

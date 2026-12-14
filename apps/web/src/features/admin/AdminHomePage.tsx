import { PageTitle } from '../../components/ui/PageTitle';

// Esqueleto do painel. As telas de cada seção chegam no passo 6.
const sections = [
  { title: 'Produtos', text: 'Cadastrar produtos, variações, fotos e estoque.' },
  { title: 'Categorias', text: 'Organizar os produtos da vitrine.' },
  { title: 'Clientes', text: 'Ver os clientes cadastrados.' },
];

export function AdminHomePage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10">
      <PageTitle title="Painel admin" />
      <p className="text-sm font-semibold tracking-wide text-brand-600 uppercase">
        Área administrativa
      </p>
      <h1 className="mt-1 text-2xl font-bold text-stone-900">Painel da loja</h1>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {sections.map((section) => (
          <div key={section.title} className="rounded-2xl border border-brand-100 bg-white p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold text-stone-900">{section.title}</h2>
              <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
                Em breve
              </span>
            </div>
            <p className="mt-2 text-sm text-stone-600">{section.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

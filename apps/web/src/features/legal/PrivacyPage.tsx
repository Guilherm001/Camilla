import { PageTitle } from '../../components/ui/PageTitle';

// MODELO de política de privacidade. Revise o texto (de preferência com um
// profissional) antes de colocar a loja no ar, e mantenha-o igual ao que o site faz.
export function PrivacyPage() {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-10 text-stone-700">
      <PageTitle title="Política de privacidade" />
      <h1 className="text-2xl font-bold text-stone-900">Política de privacidade</h1>
      <p className="mt-2 text-sm text-stone-500">
        Como a Mylla Acessórios cuida dos seus dados, de acordo com a LGPD (Lei 13.709/2018).
      </p>

      <div className="mt-8 flex flex-col gap-6 leading-relaxed">
        <section>
          <h2 className="text-lg font-bold text-stone-900">Quais dados coletamos</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              <strong>No cadastro:</strong> nome, e-mail, celular e senha (guardada de forma
              criptografada — nem nós conseguimos ver).
            </li>
            <li>
              <strong>Se você quiser, no seu perfil:</strong> CPF, data de nascimento e endereços de
              entrega.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-bold text-stone-900">Para que usamos</h2>
          <p className="mt-2">
            Para manter sua conta, entregar seus pedidos, emitir documentos fiscais e falar com você
            sobre suas compras. Não vendemos nem compartilhamos seus dados para publicidade.
          </p>
          <p className="mt-2">
            Ao digitar um CEP, consultamos o serviço público ViaCEP para preencher o endereço
            automaticamente. Só o CEP é enviado — nenhum outro dado seu.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-stone-900">Cookies</h2>
          <p className="mt-2">
            Usamos apenas um cookie essencial, que mantém você conectada à sua conta. Não usamos
            cookies de rastreamento ou de anúncios.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-stone-900">Seus direitos</h2>
          <p className="mt-2">
            Você pode ver e corrigir seus dados a qualquer momento em “Minha conta”. Em “Minha conta
            › Segurança” você também pode excluir sua conta: seus dados pessoais e endereços são
            apagados na hora.
          </p>
        </section>
      </div>
    </article>
  );
}

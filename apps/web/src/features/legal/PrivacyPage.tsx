import type { ReactNode } from 'react';
import { PageTitle } from '../../components/ui/PageTitle';
import { WHATSAPP_DISPLAY, generalMessage, whatsappUrl } from '../whatsapp/whatsapp';

// Política de privacidade. Mantenha o texto IGUAL ao que o site faz: ao ligar um
// serviço novo (ex.: e-mails, Mercado Pago, estatísticas de visitas), atualize esta
// página e a data abaixo. Uma revisão por um profissional de direito é recomendada.
const LAST_UPDATE = '16 de dezembro de 2026';

// Quem responde pela loja. Sem CNPJ, a responsável é a vendedora (pessoa física);
// o CPF aparece mascarado. Quando ela abrir o MEI, troque pelo CNPJ.
const SELLER = {
  name: 'Camilla Santos de Castro Souza',
  document: 'CPF ***.636.44*-**',
  city: 'São Caetano do Sul (SP)',
};

export function PrivacyPage() {
  const whatsapp = (
    <a
      href={whatsappUrl(generalMessage())}
      target="_blank"
      rel="noopener noreferrer"
      className="font-semibold text-brand-700 underline"
    >
      WhatsApp {WHATSAPP_DISPLAY}
    </a>
  );

  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-10 text-stone-700">
      <PageTitle title="Política de privacidade" />
      <h1 className="text-2xl font-bold text-stone-900">Política de privacidade</h1>
      <p className="mt-2 text-sm text-stone-500">
        Como a Mylla Acessórios cuida dos seus dados, de acordo com a Lei Geral de Proteção de Dados
        (LGPD, Lei 13.709/2018). Última atualização: {LAST_UPDATE}.
      </p>

      <div className="mt-8 flex flex-col gap-8 leading-relaxed">
        <Section title="Quem cuida dos seus dados">
          <p>
            A Mylla Acessórios é uma loja de {SELLER.name}, {SELLER.document}, em {SELLER.city}. Ela
            é a responsável (controladora) pelos dados pessoais tratados nesta loja e também quem
            atende os pedidos sobre eles. Para qualquer dúvida ou pedido sobre os seus dados, fale
            com a gente pelo {whatsapp}.
          </p>
        </Section>

        <Section title="Quais dados coletamos">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>No cadastro:</strong> nome, e-mail, celular e senha. A senha é guardada de
              forma embaralhada (hash), e nem a loja consegue vê-la.
            </li>
            <li>
              <strong>Se você quiser, no seu perfil:</strong> CPF, data de nascimento e endereços de
              entrega.
            </li>
            <li>
              <strong>Ao fazer um pedido:</strong> CPF (opcional; se você informar, fica salvo no
              perfil e vai junto para o pagamento), endereço de entrega, forma de entrega escolhida
              e os produtos comprados. O pedido guarda uma cópia desses dados como estavam no
              momento da compra.
            </li>
            <li>
              <strong>Dados técnicos:</strong> o endereço IP de quem acessa o site pode aparecer por
              pouco tempo nos registros do servidor. Ele é usado só para segurança, por exemplo para
              limitar tentativas erradas de login.
            </li>
          </ul>
        </Section>

        <Section title="Para que usamos e com qual base legal">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Manter a sua conta, entregar os pedidos e falar com você sobre eles:</strong>{' '}
              necessário para cumprir a compra que você fez (execução de contrato).
            </li>
            <li>
              <strong>Guardar o registro das vendas:</strong> obrigação legal.
            </li>
            <li>
              <strong>Proteger o site e a sua conta contra fraudes e invasões:</strong> legítimo
              interesse.
            </li>
          </ul>
          <p className="mt-3">
            Não vendemos os seus dados nem os usamos para publicidade. O site não tem Google
            Analytics, pixel do Facebook ou qualquer outro rastreamento de anúncios.
          </p>
        </Section>

        <Section title="Com quem compartilhamos">
          <p>Só com os serviços necessários para a loja funcionar, e só o que cada um precisa:</p>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              <strong>Cálculo do frete (Melhor Envio):</strong> recebe só o CEP de destino e o peso
              e as medidas do pacote. Nenhum dado pessoal seu.
            </li>
            <li>
              <strong>Envio pelos Correios ou transportadora:</strong> para emitir a etiqueta, a
              loja informa o seu nome, endereço e telefone e, quando a transportadora exige, o CPF.
            </li>
            <li>
              <strong>Entrega por motoboy ou Uber:</strong> o entregador recebe o seu nome, endereço
              e telefone, só para fazer a entrega.
            </li>
            <li>
              <strong>Preenchimento do endereço (ViaCEP):</strong> ao digitar um CEP, consultamos
              esse serviço público. Só o CEP é enviado.
            </li>
            <li>
              <strong>Pagamento online (Mercado Pago), quando disponível:</strong> recebe o seu
              nome, e-mail, CPF (se você informou) e os itens do pedido. Os dados do cartão você
              digita direto no site do Mercado Pago: eles nunca passam pela nossa loja.
            </li>
            <li>
              <strong>Aviso de pedido para a loja (CallMeBot e Resend):</strong> quando chega um
              pedido ou um pagamento, a loja recebe um aviso no WhatsApp e por e-mail com o número
              do pedido, o seu primeiro nome, a quantidade de peças, o valor, a forma de entrega e o
              cupom, se houver. Nenhum outro dado seu (como CPF, endereço ou telefone) vai nesse
              aviso.
            </li>
            <li>
              <strong>Hospedagem:</strong> o site, o banco de dados e as fotos dos produtos ficam em
              provedores de nuvem (Render, Neon e Cloudinary), com servidores nos Estados Unidos.
              Eles guardam os dados para a loja e não podem usá-los para outros fins. Essa
              transferência internacional segue as regras da LGPD.
            </li>
          </ul>
        </Section>

        <Section title="WhatsApp e rastreio">
          <p>
            Os botões de WhatsApp abrem uma conversa com a loja com uma mensagem já escrita (o
            produto ou o orçamento da sacola). A mensagem é montada no seu aparelho e só é enviada
            se você tocar em enviar. A conversa segue as regras de privacidade do WhatsApp.
          </p>
          <p className="mt-3">
            O botão “Acompanhar a entrega” abre o site Melhor Rastreio com o código de rastreio do
            pedido. Lá valem as regras de privacidade daquele site.
          </p>
        </Section>

        <Section title="E-mails">
          <p>
            Quando enviamos e-mails, eles são só sobre a sua conta e os seus pedidos, por exemplo o
            link para criar uma senha nova quando você pede. Não enviamos propaganda sem a sua
            autorização.
          </p>
        </Section>

        <Section title="Cookies e armazenamento no navegador">
          <p>
            Usamos apenas um cookie essencial, que mantém você conectada à sua conta. Não usamos
            cookies de rastreamento ou de anúncios.
          </p>
          <p className="mt-3">
            A sua sacola fica guardada no próprio navegador (armazenamento local), para não se
            perder se você fechar a página. Ela contém só os produtos e as quantidades escolhidas.
          </p>
        </Section>

        <Section title="Como protegemos os seus dados">
          <ul className="list-disc space-y-2 pl-5">
            <li>Conexão sempre criptografada (HTTPS).</li>
            <li>Senhas guardadas com hash forte (argon2), que não pode ser desfeito.</li>
            <li>
              Cookie de acesso protegido contra roubo por scripts, e limite de tentativas erradas de
              login.
            </li>
            <li>
              Ao trocar a senha, a sua conta é desconectada de todos os outros aparelhos. O link de
              “Esqueci minha senha” vale por 1 hora e uma vez só.
            </li>
          </ul>
        </Section>

        <Section title="Por quanto tempo guardamos">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Dados da conta e endereços:</strong> enquanto a sua conta existir.
            </li>
            <li>
              <strong>Pedidos:</strong> pelo prazo exigido pela legislação fiscal (em geral, 5
              anos), mesmo que você exclua a conta.
            </li>
          </ul>
        </Section>

        <Section title="Seus direitos">
          <p>Pela LGPD, você pode, a qualquer momento:</p>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>confirmar se tratamos dados seus e ter acesso a eles;</li>
            <li>corrigir dados incompletos, errados ou desatualizados;</li>
            <li>pedir a exclusão, a anonimização ou o bloqueio de dados desnecessários;</li>
            <li>pedir a portabilidade dos seus dados para outro fornecedor;</li>
            <li>saber com quem os seus dados são compartilhados;</li>
            <li>reclamar na Autoridade Nacional de Proteção de Dados (ANPD).</li>
          </ul>
          <p className="mt-3">
            Você mesma pode ver e corrigir os seus dados em “Minha conta”. Em “Minha conta ›
            Segurança” você pode excluir a sua conta: os seus dados pessoais e endereços são
            apagados na hora. Os pedidos já feitos continuam registrados pelo prazo da legislação
            fiscal, como explicado acima. Para os outros pedidos, fale com a gente pelo {whatsapp}.
          </p>
        </Section>

        <Section title="Mudanças nesta política">
          <p>
            Se a loja passar a usar um serviço novo ou mudar o uso dos dados, esta página será
            atualizada e a data no topo vai mudar.
          </p>
        </Section>
      </div>
    </article>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-lg font-bold text-stone-900">{title}</h2>
      {children}
    </section>
  );
}

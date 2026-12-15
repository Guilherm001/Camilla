import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { useNotificationStatus, useSendTestNotification } from '../use-admin';
import { Card } from './SettingsCard';

/**
 * Avisos de pedidos no WhatsApp da vendedora (CallMeBot). Liga pelas variáveis
 * SELLER_WHATSAPP e CALLMEBOT_API_KEY no servidor; aqui ela vê se está ligado e testa.
 */
export function WhatsAppAlertsCard() {
  const status = useNotificationStatus();
  const test = useSendTestNotification();

  return (
    <Card title="Avisos de pedidos no WhatsApp">
      {status.isPending ? (
        <p className="text-sm text-stone-500">Carregando…</p>
      ) : status.isError ? (
        <Alert>Não foi possível ver a situação dos avisos.</Alert>
      ) : status.data.whatsapp ? (
        <div className="flex flex-col gap-3">
          <p className="flex items-center gap-2 text-sm text-stone-700">
            <span className="size-2.5 shrink-0 rounded-full bg-emerald-500" aria-hidden />
            <span>
              <strong>Ligado.</strong> Você recebe uma mensagem a cada pedido novo e a cada
              pagamento aprovado.
            </span>
          </p>
          {status.data.simulated && (
            <Alert variant="info">
              Modo de desenvolvimento: as mensagens aparecem no terminal da API em vez de irem para
              o WhatsApp.
            </Alert>
          )}
          <div>
            <Button variant="secondary" isLoading={test.isPending} onClick={() => test.mutate()}>
              Enviar mensagem de teste
            </Button>
          </div>
          {test.isSuccess && (
            <Alert variant="success">
              {status.data.simulated
                ? 'Mensagem enviada para o terminal da API.'
                : 'Mensagem enviada! Confira o seu WhatsApp (pode levar alguns segundos).'}
            </Alert>
          )}
          {test.error && <Alert>{test.error.message}</Alert>}
        </div>
      ) : (
        <div className="flex flex-col gap-2 text-sm text-stone-700">
          <p className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-full bg-stone-300" aria-hidden />
            <strong>Desligado.</strong>
          </p>
          <p>Para receber um aviso no seu WhatsApp a cada pedido novo:</p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>
              No site <strong>callmebot.com</strong>, veja o número do robô e salve nos seus
              contatos.
            </li>
            <li>
              Mande para ele a mensagem <em>I allow callmebot to send me messages</em>.
            </li>
            <li>Ele responde com uma chave (APIKEY). Passe essa chave para quem cuida do site.</li>
          </ol>
          <p className="text-stone-500">
            A chave vai junto com o seu número nas configurações do servidor (nunca aqui no painel).
          </p>
        </div>
      )}
    </Card>
  );
}

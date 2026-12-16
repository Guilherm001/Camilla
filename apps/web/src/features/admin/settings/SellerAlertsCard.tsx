import type { ReactNode } from 'react';
import type { NotificationChannel } from '../../../api/admin';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { useNotificationStatus, useSendTestNotification } from '../use-admin';
import { Card } from './SettingsCard';

/**
 * Avisos de pedidos para a vendedora: WhatsApp (CallMeBot) e, de reserva, e-mail (Resend).
 * Ligam pelas variáveis no servidor; aqui ela vê se estão ligados e testa cada um.
 */
export function SellerAlertsCard() {
  const status = useNotificationStatus();

  return (
    <Card title="Avisos de pedidos">
      {status.isPending ? (
        <p className="text-sm text-stone-500">Carregando…</p>
      ) : status.isError ? (
        <Alert>Não foi possível ver a situação dos avisos.</Alert>
      ) : (
        <div className="flex flex-col gap-5">
          <p className="text-sm text-stone-600">
            A cada pedido novo e pagamento aprovado, você recebe um aviso. O e-mail é a reserva: se
            o WhatsApp falhar, o aviso chega por lá.
          </p>

          <Channel
            channel="whatsapp"
            title="WhatsApp"
            on={status.data.whatsapp}
            simulated={status.data.simulated}
            okMessage={
              status.data.simulated
                ? 'Mensagem enviada para o terminal da API.'
                : 'Mensagem enviada! Confira o seu WhatsApp (pode levar alguns segundos).'
            }
          >
            <ol className="list-decimal space-y-1 pl-5">
              <li>
                No site <strong>callmebot.com</strong>, veja o número do robô e salve nos seus
                contatos.
              </li>
              <li>
                Mande para ele a mensagem <em>I allow callmebot to send me messages</em>.
              </li>
              <li>
                Ele responde com uma chave (APIKEY). Passe essa chave para quem cuida do site.
              </li>
            </ol>
          </Channel>

          <Channel
            channel="email"
            title="E-mail (reserva)"
            on={status.data.email}
            okMessage="E-mail enviado! Confira a sua caixa de entrada (e a pasta de spam)."
          >
            <ol className="list-decimal space-y-1 pl-5">
              <li>
                Crie uma conta grátis em <strong>resend.com</strong> com o e-mail que vai receber os
                avisos.
              </li>
              <li>
                Em <em>API Keys</em>, crie uma chave (começa com <code>re_</code>).
              </li>
              <li>Passe a chave e o e-mail para quem cuida do site.</li>
            </ol>
          </Channel>

          <p className="text-xs text-stone-500">
            As chaves ficam nas configurações do servidor (nunca aqui no painel).
          </p>
        </div>
      )}
    </Card>
  );
}

function Channel({
  channel,
  title,
  on,
  simulated = false,
  okMessage,
  children,
}: {
  channel: NotificationChannel;
  title: string;
  on: boolean;
  simulated?: boolean;
  okMessage: string;
  /** Como ligar (aparece quando está desligado) */
  children: ReactNode;
}) {
  const test = useSendTestNotification();

  return (
    <section className="flex flex-col gap-3 border-t border-brand-100 pt-4 text-sm text-stone-700">
      <h3 className="flex items-center gap-2">
        <span
          className={`size-2.5 shrink-0 rounded-full ${on ? 'bg-emerald-500' : 'bg-stone-300'}`}
          aria-hidden
        />
        <span className="font-bold text-stone-900">{title}</span>
        <span className="text-stone-500">· {on ? 'Ligado' : 'Desligado'}</span>
      </h3>

      {on ? (
        <>
          {simulated && (
            <Alert variant="info">
              Modo de desenvolvimento: as mensagens aparecem no terminal da API em vez de irem para
              o WhatsApp.
            </Alert>
          )}
          <div>
            <Button
              variant="secondary"
              isLoading={test.isPending}
              onClick={() => test.mutate(channel)}
            >
              {channel === 'email' ? 'Enviar e-mail de teste' : 'Enviar mensagem de teste'}
            </Button>
          </div>
          {test.isSuccess && <Alert variant="success">{okMessage}</Alert>}
          {test.error && <Alert>{test.error.message}</Alert>}
        </>
      ) : (
        <div className="flex flex-col gap-2">
          <p>Para ligar:</p>
          {children}
        </div>
      )}
    </section>
  );
}

import type { ReactNode } from 'react';
import { useLocation } from 'react-router';
import { WhatsAppIcon } from '../../components/ui/icons';
import { generalMessage, whatsappUrl } from './whatsapp';

/**
 * Botão (link) que abre o WhatsApp do vendedor com a mensagem pronta.
 * Abre em outra aba: no celular, o próprio sistema leva para o app.
 */
export function WhatsAppButton({
  message,
  children,
  className = '',
}: {
  message: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <a
      href={whatsappUrl(message)}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-emerald-600 bg-white px-6 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 ${className}`}
    >
      <WhatsAppIcon className="size-5" />
      {children}
    </a>
  );
}

/** Botão redondo flutuante, no canto da tela, para conversar sem escolher produto. */
export function WhatsAppFloatingButton() {
  const { pathname } = useLocation();
  // O painel admin é para o vendedor: lá o botão não faz sentido
  if (pathname.startsWith('/admin')) return null;

  return (
    <a
      href={whatsappUrl(generalMessage())}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Conversar com a loja no WhatsApp"
      title="Conversar no WhatsApp"
      className="fixed right-4 bottom-4 z-30 flex size-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg shadow-emerald-900/20 transition-transform hover:scale-105 hover:bg-emerald-700 sm:right-6 sm:bottom-6"
    >
      <WhatsAppIcon className="size-7" />
    </a>
  );
}

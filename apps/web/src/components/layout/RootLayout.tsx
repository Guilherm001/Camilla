import { Outlet, ScrollRestoration } from 'react-router';
import { WhatsAppFloatingButton } from '../../features/whatsapp/WhatsAppButton';
import { Footer } from './Footer';
import { Header } from './Header';

/** Estrutura comum de todas as páginas: cabeçalho, conteúdo (Outlet) e rodapé. */
export function RootLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
      <Footer />
      <WhatsAppFloatingButton />
      <ScrollRestoration />
    </div>
  );
}

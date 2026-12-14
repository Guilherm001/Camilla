import { Link } from 'react-router';
import { generalMessage, WHATSAPP_DISPLAY, whatsappUrl } from '../../features/whatsapp/whatsapp';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-brand-100 bg-brand-50">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 pt-10 pb-24 text-center text-sm text-stone-600 sm:flex-row sm:justify-between sm:pb-10 sm:text-left">
        <Logo />
        <nav className="flex flex-wrap justify-center gap-x-6 gap-y-2" aria-label="Links do rodapé">
          <a
            href={whatsappUrl(generalMessage())}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-brand-700"
          >
            WhatsApp {WHATSAPP_DISPLAY}
          </a>
          <Link to="/privacidade" className="hover:text-brand-700">
            Política de privacidade
          </Link>
        </nav>
        <p>© {new Date().getFullYear()} Mylla Acessórios</p>
      </div>
    </footer>
  );
}

import { Link } from 'react-router';

/** Logo em texto (fica nítida em qualquer tela). Troque por <img> quando tiver o arquivo final. */
export function Logo({ size = 'md', onClick }: { size?: 'md' | 'lg'; onClick?: () => void }) {
  return (
    <Link
      to="/"
      onClick={onClick}
      className="inline-flex flex-col items-center leading-none"
      aria-label="Mylla Acessórios — página inicial"
    >
      <span
        className={`font-script text-brand-600 ${size === 'lg' ? 'text-5xl' : 'text-3xl sm:text-4xl'}`}
      >
        Mylla Acessórios
      </span>
      <span
        className={`font-semibold tracking-[0.4em] text-brand-500 uppercase ${size === 'lg' ? 'mt-1 text-xs' : 'text-[0.55rem]'}`}
      >
        Exclusivos
      </span>
    </Link>
  );
}

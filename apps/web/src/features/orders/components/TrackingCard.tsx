import { useEffect, useRef, useState } from 'react';
import type { OrderDetail } from '@loja/shared';
import { trackingUrl } from '../order-progress';

/**
 * O código de rastreio, com botão para copiar e link para acompanhar a
 * entrega. Não aparece enquanto a loja não informar o código.
 */
export function TrackingCard({ order }: { order: Pick<OrderDetail, 'trackingCode'> }) {
  const [copied, setCopied] = useState(false);
  const codeRef = useRef<HTMLParagraphElement>(null);

  // O "Copiado!" some sozinho depois de 2 segundos
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const code = order.trackingCode;
  if (!code) return null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(code!);
      setCopied(true);
    } catch {
      // Navegador sem permissão para copiar: deixa o código selecionado,
      // pronto para a pessoa copiar (Ctrl+C ou segurar o dedo no celular)
      const selection = window.getSelection();
      if (codeRef.current && selection) {
        selection.selectAllChildren(codeRef.current);
      }
    }
  }

  return (
    <section className="rounded-2xl border border-brand-100 bg-brand-50 p-5">
      <h2 className="font-bold text-stone-900">Rastreio</h2>
      <p
        ref={codeRef}
        className="mt-2 font-mono text-lg font-semibold break-all text-stone-900 select-all"
      >
        {code}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={copy}
          className="rounded-full border border-brand-300 bg-white px-4 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-100"
        >
          {copied ? 'Copiado!' : 'Copiar código'}
        </button>
        <a
          href={trackingUrl(code)}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Acompanhar a entrega
          <span className="sr-only"> (abre em outra aba)</span>
        </a>
      </div>
      <span className="sr-only" aria-live="polite">
        {copied ? 'Código copiado' : ''}
      </span>
    </section>
  );
}

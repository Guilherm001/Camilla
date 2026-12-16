import type { Receipt } from '@loja/shared';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Alert } from '../../../components/ui/Alert';
import { Button, buttonClasses } from '../../../components/ui/Button';
import { PageTitle } from '../../../components/ui/PageTitle';
import { PageSpinner, Spinner } from '../../../components/ui/Spinner';
import {
  ArrowLeftIcon,
  CheckIcon,
  CopyIcon,
  ImageIcon,
  ReceiptIcon,
  WhatsAppIcon,
} from '../../../components/ui/icons';
import { customerWhatsappUrl } from '../orders/customer-messages';
import { AdminHeader } from '../AdminLayout';
import { todayInBrazil } from '../control/period';
import { useReceipt } from '../use-admin';
import { jpegToPdf } from './image-pdf';
import { canvasToBlob, drawReceipt } from './receipt-canvas';
import { receiptFileName, receiptText, storeInfo } from './receipt-text';

type Files = { png: File; pdf: File; previewUrl: string };

/**
 * /admin/comprovante/pedido/:numero e /admin/comprovante/venda/:id
 * Mostra o comprovante e deixa enviar por WhatsApp como texto, imagem ou PDF.
 */
export function ReceiptPage() {
  const params = useParams();
  const kind = params.kind === 'venda' ? 'sale' : 'order';
  const ref = params.ref ?? '';
  const receipt = useReceipt(kind, ref);
  const back =
    kind === 'order'
      ? { to: `/admin/pedidos/${ref}`, label: `Pedido #${ref}` }
      : { to: '/admin/vendas', label: 'Vendas por fora' };

  return (
    <>
      <PageTitle title="Comprovante · Painel admin" />
      <Link
        to={back.to}
        className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"
      >
        <ArrowLeftIcon className="size-4" /> {back.label}
      </Link>

      {receipt.isPending ? (
        <PageSpinner />
      ) : receipt.isError ? (
        <Alert>{receipt.error.message || 'Não foi possível carregar o comprovante.'}</Alert>
      ) : (
        <ReceiptView receipt={receipt.data} />
      )}
    </>
  );
}

function ReceiptView({ receipt }: { receipt: Receipt }) {
  const store = useMemo(() => storeInfo(), []);
  const text = useMemo(() => receiptText(receipt, store), [receipt, store]);
  const fileName = receiptFileName(receipt);
  const [files, setFiles] = useState<Files | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState('');

  // Gera a imagem e o PDF assim que a página abre. Precisa ser antes do toque no
  // botão: o iPhone só deixa compartilhar arquivo logo depois do toque, sem espera.
  useEffect(() => {
    let cancelled = false;
    let previewUrl = '';
    (async () => {
      try {
        const canvas = await drawReceipt(receipt, store, todayInBrazil());
        const png = await canvasToBlob(canvas, 'image/png');
        const jpeg = await canvasToBlob(canvas, 'image/jpeg', 0.92);
        const pdf = jpegToPdf(
          new Uint8Array(await jpeg.arrayBuffer()),
          canvas.width,
          canvas.height,
        );
        if (cancelled) return;
        previewUrl = URL.createObjectURL(png);
        setFiles({
          png: new File([png], `${fileName}.png`, { type: 'image/png' }),
          pdf: new File([pdf], `${fileName}.pdf`, { type: 'application/pdf' }),
          previewUrl,
        });
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [receipt, store, fileName]);

  async function copyText() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setNotice('Não deu para copiar. Use o botão do WhatsApp.');
    }
  }

  /** No celular abre a janela de compartilhar (com o WhatsApp); no PC baixa o arquivo. */
  async function share(file: File) {
    setNotice('');
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: `Comprovante ${receipt.title}` });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return; // ela desistiu
      }
    }
    download(file);
    setNotice(
      `O arquivo ${file.name} foi baixado. No WhatsApp, toque no clipe 📎 e escolha esse arquivo.`,
    );
  }

  const phone = receipt.customer?.phone ?? null;

  return (
    <>
      <AdminHeader
        title={`Comprovante · ${receipt.title}`}
        description={
          receipt.customer
            ? `Para ${receipt.customer.name}. Escolha como enviar.`
            : 'Escolha como enviar.'
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_1fr] lg:items-start">
        <div className="order-2 lg:order-1">
          {failed ? (
            <Alert>Não foi possível montar a imagem. O texto continua funcionando.</Alert>
          ) : files ? (
            <img
              src={files.previewUrl}
              alt={`Comprovante do ${receipt.title}`}
              className="w-full rounded-2xl shadow-lg shadow-brand-900/10"
            />
          ) : (
            <div className="flex aspect-[3/4] items-center justify-center rounded-2xl bg-brand-50">
              <Spinner />
            </div>
          )}
        </div>

        <div className="order-1 flex flex-col gap-4 lg:order-2">
          <section className="rounded-2xl border border-brand-100 bg-white p-4 sm:p-6">
            <h3 className="font-bold text-stone-900">Mensagem de texto</h3>
            <p className="mt-1 text-sm text-stone-600">
              {phone
                ? 'Abre a conversa com a cliente já com o comprovante escrito.'
                : 'Ela não tem telefone cadastrado: o WhatsApp vai pedir para escolher a conversa.'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a
                href={customerWhatsappUrl(phone, text)}
                target="_blank"
                rel="noreferrer"
                className={buttonClasses('primary', 'bg-emerald-600 hover:bg-emerald-700')}
              >
                <WhatsAppIcon className="size-5" /> Enviar no WhatsApp
              </a>
              <Button variant="secondary" onClick={copyText}>
                {copied ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
                {copied ? 'Copiado!' : 'Copiar texto'}
              </Button>
            </div>
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-semibold text-brand-700">Ver o texto</summary>
              <pre className="mt-2 rounded-xl bg-stone-50 p-3 font-sans text-xs whitespace-pre-wrap text-stone-800">
                {text}
              </pre>
            </details>
          </section>

          <section className="rounded-2xl border border-brand-100 bg-white p-4 sm:p-6">
            <h3 className="font-bold text-stone-900">Imagem ou PDF</h3>
            <p className="mt-1 text-sm text-stone-600">
              No celular, toque e escolha o WhatsApp na lista. No computador, o arquivo é baixado.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button disabled={!files} onClick={() => files && share(files.png)}>
                <ImageIcon className="size-5" /> Enviar imagem
              </Button>
              <Button
                variant="secondary"
                disabled={!files}
                onClick={() => files && share(files.pdf)}
              >
                <ReceiptIcon className="size-5" /> Enviar PDF
              </Button>
            </div>
            {files && (
              <p className="mt-3 flex flex-wrap gap-x-4 text-sm">
                <button
                  type="button"
                  onClick={() => download(files.png)}
                  className="font-semibold text-brand-700 hover:underline"
                >
                  Baixar imagem
                </button>
                <button
                  type="button"
                  onClick={() => download(files.pdf)}
                  className="font-semibold text-brand-700 hover:underline"
                >
                  Baixar PDF
                </button>
              </p>
            )}
          </section>

          {notice && <Alert variant="info">{notice}</Alert>}

          <p className="text-xs text-stone-500">
            A mensagem de texto não leva o CPF. Na imagem e no PDF ele aparece escondido (só alguns
            números).
          </p>
        </div>
      </div>
    </>
  );
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

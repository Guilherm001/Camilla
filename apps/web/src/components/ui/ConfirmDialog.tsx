import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from './Button';

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  isLoading?: boolean;
  /** Ação destrutiva (excluir): botão vermelho */
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * Janela de confirmação usando o <dialog> nativo do navegador: ele já cuida do
 * fundo escuro, de prender o foco dentro da janela e de fechar com a tecla Esc.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  isLoading,
  danger = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  // Sincroniza a prop `open` com o estado do <dialog> (que é controlado por métodos)
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onCancel}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl p-6 shadow-xl backdrop:bg-stone-900/40"
    >
      <h2 className="text-lg font-bold text-stone-900">{title}</h2>
      {children && <div className="mt-2 text-sm text-stone-600">{children}</div>}
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={isLoading}>
          Cancelar
        </Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} isLoading={isLoading}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}

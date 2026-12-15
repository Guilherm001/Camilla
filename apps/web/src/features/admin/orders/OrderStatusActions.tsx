import { useState } from 'react';
import { ORDER_STATUS_LABELS, type OrderDetail } from '@loja/shared';
import { ApiRequestError } from '../../../api/client';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { TextAreaField } from '../../../components/ui/TextAreaField';
import { TextField } from '../../../components/ui/TextField';
import { useUpdateOrderStatus } from '../use-admin';
import { orderActionsFor, type OrderAction } from './order-actions';

const NOTE_MAX = 500;
const TRACKING_MAX = 50;

/**
 * Botões para mudar a situação do pedido. Cada botão abre uma janela de
 * confirmação com observação opcional (a cliente vê) e, ao enviar, o rastreio.
 */
export function OrderStatusActions({ order }: { order: OrderDetail }) {
  const update = useUpdateOrderStatus();
  const [action, setAction] = useState<OrderAction | null>(null);
  const [note, setNote] = useState('');
  const [trackingCode, setTrackingCode] = useState('');
  const [trackingError, setTrackingError] = useState<string>();

  const actions = orderActionsFor(order.status, { shippingPending: order.shippingPending });

  function open(next: OrderAction) {
    update.reset();
    setNote('');
    setTrackingCode('');
    setTrackingError(undefined);
    setAction(next);
  }

  function close() {
    if (!update.isPending) setAction(null);
  }

  function confirm() {
    if (!action) return;
    if (action.needsTracking && !trackingCode.trim()) {
      setTrackingError('Informe o código de rastreio');
      return;
    }
    update.mutate(
      {
        number: order.number,
        status: action.to,
        note,
        trackingCode: action.needsTracking ? trackingCode : undefined,
      },
      { onSuccess: () => setAction(null) },
    );
  }

  const serverError = update.error;
  const fieldError =
    serverError instanceof ApiRequestError ? serverError.fields?.trackingCode?.[0] : undefined;

  return (
    <section className="rounded-2xl border border-brand-100 bg-white p-5">
      <h2 className="mb-3 font-bold text-stone-900">Atualizar situação</h2>

      {actions.length === 0 ? (
        <p className="text-sm text-stone-600">
          Este pedido está finalizado: a situação não muda mais.
        </p>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {actions.map((item) => (
            <Button
              key={item.to}
              variant={item.danger ? 'dangerOutline' : 'primary'}
              onClick={() => open(item)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      )}

      {/* Mensagem depois de salvar, anunciada para leitores de tela */}
      <p className="sr-only" role="status">
        {update.isSuccess ? `Situação atualizada: ${ORDER_STATUS_LABELS[update.data.status]}` : ''}
      </p>

      <ConfirmDialog
        open={action !== null}
        title={action?.title ?? ''}
        confirmLabel={action?.label ?? ''}
        danger={action?.danger}
        isLoading={update.isPending}
        onConfirm={confirm}
        onCancel={close}
      >
        <div className="flex flex-col gap-4">
          <p>{action?.description}</p>

          {action?.needsTracking && (
            <TextField
              label="Código de rastreio"
              value={trackingCode}
              maxLength={TRACKING_MAX}
              autoComplete="off"
              placeholder="Ex.: AA123456789BR"
              error={trackingError ?? fieldError}
              onChange={(e) => {
                setTrackingCode(e.target.value);
                setTrackingError(undefined);
              }}
            />
          )}

          <TextAreaField
            label="Observação (opcional)"
            hint="A cliente verá esta observação no pedido."
            rows={3}
            value={note}
            maxLength={NOTE_MAX}
            onChange={(e) => setNote(e.target.value)}
          />

          {serverError && !fieldError && <Alert>{serverError.message}</Alert>}
        </div>
      </ConfirmDialog>
    </section>
  );
}

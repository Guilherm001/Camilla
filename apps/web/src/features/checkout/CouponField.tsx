import { useState } from 'react';
import type { CouponCheckResult } from '@loja/shared';
import { Button } from '../../components/ui/Button';
import { CheckIcon } from '../../components/ui/icons';

type Props = {
  /** Código que a pessoa aplicou (null = nenhum) */
  code: string | null;
  /** Resultado da conferência na API */
  coupon?: CouponCheckResult;
  isChecking: boolean;
  error?: string;
  onApply: (code: string) => void;
  onRemove: () => void;
};

/** "Tem um cupom?": campo + Aplicar; depois de aceito, mostra o desconto e "Remover". */
export function CouponField({ code, coupon, isChecking, error, onApply, onRemove }: Props) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);

  if (code && coupon && !error) {
    return (
      <div className="flex items-start justify-between gap-3 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm">
        <p className="flex items-start gap-2 text-emerald-800">
          <CheckIcon className="mt-0.5 size-4 shrink-0" />
          <span>
            Cupom <strong>{coupon.code}</strong> aplicado: {coupon.description}.
          </span>
        </p>
        <button
          type="button"
          onClick={() => {
            setText('');
            onRemove();
          }}
          className="shrink-0 font-semibold text-stone-600 underline-offset-2 hover:underline"
        >
          Remover
        </button>
      </div>
    );
  }

  if (!open && !code) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="self-start text-sm font-semibold text-brand-700 underline-offset-2 hover:underline"
      >
        Tem um cupom de desconto?
      </button>
    );
  }

  return (
    <form
      className="flex flex-col gap-1.5"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim()) onApply(text.trim().toUpperCase());
      }}
    >
      <label htmlFor="cupom" className="text-sm font-semibold text-stone-800">
        Cupom de desconto
      </label>
      <div className="flex gap-2">
        <input
          id="cupom"
          value={text}
          autoFocus
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={30}
          placeholder="Ex.: NATAL10"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'cupom-erro' : undefined}
          onChange={(event) => setText(event.target.value.toUpperCase())}
          className={`min-w-0 flex-1 rounded-xl border bg-white px-3 py-2.5 text-sm uppercase outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 ${
            error ? 'border-red-400' : 'border-stone-300'
          }`}
        />
        <Button type="submit" variant="secondary" isLoading={isChecking} disabled={!text.trim()}>
          Aplicar
        </Button>
      </div>
      {error && (
        <p id="cupom-erro" className="text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      {code && (
        <button
          type="button"
          onClick={() => {
            setText('');
            setOpen(false);
            onRemove();
          }}
          className="self-start text-sm font-semibold text-stone-600 underline-offset-2 hover:underline"
        >
          Continuar sem cupom
        </button>
      )}
    </form>
  );
}

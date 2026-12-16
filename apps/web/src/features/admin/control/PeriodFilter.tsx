import { useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  PERIOD_PRESETS,
  formatPeriod,
  periodFromParams,
  todayInBrazil,
  type PeriodPreset,
} from './period';

/** O período escolhido, guardado na URL (dá para voltar e compartilhar o link). */
export function usePeriod(fallback: PeriodPreset) {
  const [params, setParams] = useSearchParams();
  const period = periodFromParams(params, fallback, todayInBrazil());

  function update(changes: Record<string, string | null>) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
          if (value === null) next.delete(key);
          else next.set(key, value);
        }
        next.delete('pagina'); // período novo volta para a página 1
        next.delete('registrada');
        next.delete('venda');
        return next;
      },
      { replace: true },
    );
  }

  return {
    ...period,
    params,
    update,
    choosePreset: (preset: PeriodPreset) => update({ periodo: preset, de: null, ate: null }),
    chooseCustom: (from: string, to: string) => update({ periodo: null, de: from, ate: to }),
  };
}

export type PeriodState = ReturnType<typeof usePeriod>;

const chip = (active: boolean) =>
  `min-h-10 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors ${
    active
      ? 'border-brand-600 bg-brand-600 text-white'
      : 'border-brand-200 bg-white text-stone-700 hover:border-brand-400'
  }`;

/** Atalhos de período + "Escolher datas". No celular, os atalhos rolam para o lado. */
export function PeriodFilter({ period }: { period: PeriodState }) {
  const custom = period.preset === 'personalizado';
  const [open, setOpen] = useState(custom);
  const [from, setFrom] = useState(period.from);
  const [to, setTo] = useState(period.to);
  const invalid = !from || !to || from > to;

  return (
    <div className="flex flex-col gap-3">
      <div
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
        role="group"
        aria-label="Período"
      >
        {PERIOD_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={period.preset === p.id}
            className={chip(period.preset === p.id)}
            onClick={() => {
              setOpen(false);
              period.choosePreset(p.id);
            }}
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={custom}
          aria-expanded={open}
          className={chip(custom || open)}
          onClick={() => {
            setFrom(period.from);
            setTo(period.to);
            setOpen((v) => !v);
          }}
        >
          Escolher datas
        </button>
      </div>

      {open && (
        <form
          className="flex flex-wrap items-end gap-3 rounded-2xl border border-brand-100 bg-white p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!invalid) period.chooseCustom(from, to);
          }}
        >
          <label className="flex flex-col gap-1 text-sm font-semibold text-stone-700">
            De
            <input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(e) => setFrom(e.target.value)}
              className="h-11 rounded-xl border border-stone-300 px-3 text-base font-normal"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold text-stone-700">
            Até
            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) => setTo(e.target.value)}
              className="h-11 rounded-xl border border-stone-300 px-3 text-base font-normal"
            />
          </label>
          <button
            type="submit"
            disabled={invalid}
            className="min-h-11 rounded-full bg-brand-600 px-5 text-sm font-semibold text-white disabled:opacity-50"
          >
            Ver período
          </button>
        </form>
      )}

      <p className="text-sm text-stone-600">
        Período: <strong className="text-stone-800">{formatPeriod(period)}</strong>
      </p>
    </div>
  );
}

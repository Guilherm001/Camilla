import { useState, type ReactNode } from 'react';
import type { SalesReport } from '@loja/shared';
import { formatMoney } from '../../../lib/money';
import { shortLabel } from './period';

// Cores validadas para daltonismo (rosa da marca x azul) e com contraste no fundo branco
export const SITE_COLOR = '#c04566';
export const MANUAL_COLOR = '#2f7fc1';

type Series = SalesReport['series'];

/** Números redondos para o eixo: 0, 50, 100, 150... (em reais) */
function niceMax(maxCents: number) {
  const reais = Math.max(maxCents / 100, 1);
  const magnitude = 10 ** Math.floor(Math.log10(reais / 4));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s * 4 >= reais)!;
  return { maxCents: step * 4 * 100, stepCents: step * 100 };
}

const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
const axisLabel = (cents: number) =>
  cents >= 1_000_000 ? `R$ ${compact.format(cents / 100)}` : formatMoney(cents).replace(',00', '');

/**
 * Colunas empilhadas: site (embaixo) + fora do site (em cima), uma por dia ou mês.
 * Tocar/passar o mouse numa coluna mostra os valores dela logo acima do gráfico.
 */
export function SalesChart({
  series,
  showSite,
  showManual,
}: {
  series: Series;
  showSite: boolean;
  showManual: boolean;
}) {
  const points = series.points.map((p) => ({
    ...p,
    siteCents: showSite ? p.siteCents : 0,
    manualCents: showManual ? p.manualCents : 0,
  }));
  const max = Math.max(...points.map((p) => p.siteCents + p.manualCents), 0);
  const [active, setActive] = useState<number | null>(null);
  const { maxCents, stepCents } = niceMax(max);
  const ticks = [4, 3, 2, 1, 0].map((i) => i * stepCents);
  // Quantos rótulos cabem embaixo (no máximo ~8)
  const labelEvery = Math.max(1, Math.ceil(points.length / 8));
  const shown = active !== null ? points[active] : null;
  const both = showSite && showManual;

  return (
    <figure className="flex flex-col gap-3">
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        {shown ? (
          <p className="text-stone-700" aria-live="polite">
            <strong className="text-stone-900">{shortLabel(shown.key)}</strong>
            {' · '}
            {both && (
              <>
                Site {formatMoney(shown.siteCents)} · Fora do site {formatMoney(shown.manualCents)}
                {' · '}
              </>
            )}
            <strong>Total {formatMoney(shown.siteCents + shown.manualCents)}</strong>
          </p>
        ) : (
          <p className="text-stone-500">Toque numa coluna para ver os valores.</p>
        )}
        {both && (
          <div className="flex gap-4 text-stone-700">
            <Legend color={SITE_COLOR} label="Site" />
            <Legend color={MANUAL_COLOR} label="Fora do site" />
          </div>
        )}
      </div>

      <div className="flex gap-2">
        {/* Eixo dos valores */}
        <div className="flex h-48 flex-col justify-between text-right text-[11px] text-stone-500 tabular-nums">
          {ticks.map((t) => (
            <span
              key={t}
              className="-translate-y-1/2 leading-none first:translate-y-0 last:translate-y-0"
            >
              {axisLabel(t)}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div className="relative h-48">
            {/* Linhas de grade, bem discretas */}
            {ticks.map((t) => (
              <div
                key={t}
                className="absolute inset-x-0 border-t border-stone-100"
                style={{ bottom: `${(t / maxCents) * 100}%` }}
              />
            ))}
            <div
              className="absolute inset-0 flex items-end gap-0.5"
              onMouseLeave={() => setActive(null)}
            >
              {points.map((p, i) => {
                const total = p.siteCents + p.manualCents;
                const label = `${shortLabel(p.key)}: ${formatMoney(total)}`;
                return (
                  <button
                    key={p.key}
                    type="button"
                    aria-label={label}
                    title={label}
                    onMouseEnter={() => setActive(i)}
                    onFocus={() => setActive(i)}
                    onClick={() => setActive(i)}
                    className={`group flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-t outline-offset-0 ${
                      active === i ? 'bg-stone-100/70' : ''
                    }`}
                  >
                    <span
                      className="flex w-full max-w-6 flex-col justify-end gap-0.5"
                      style={{ height: `${(total / maxCents) * 100}%` }}
                    >
                      {p.manualCents > 0 && (
                        <span
                          className="block min-h-0.5 w-full rounded-t"
                          style={{ flexGrow: p.manualCents, background: MANUAL_COLOR }}
                        />
                      )}
                      {p.siteCents > 0 && (
                        <span
                          className={`block min-h-0.5 w-full ${p.manualCents > 0 ? '' : 'rounded-t'}`}
                          style={{ flexGrow: p.siteCents, background: SITE_COLOR }}
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          {/* Eixo das datas */}
          <div className="mt-1 flex gap-0.5 border-t border-stone-300 pt-1 text-[11px] text-stone-500">
            {points.map((p, i) => (
              <span
                key={p.key}
                className="min-w-0 flex-1 overflow-visible text-center whitespace-nowrap"
              >
                {i % labelEvery === 0 ? shortLabel(p.key) : ''}
              </span>
            ))}
          </div>
        </div>
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer font-semibold text-brand-700">Ver em tabela</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead className="text-xs text-stone-500 uppercase">
            <tr>
              <th className="py-1">{series.grouping === 'day' ? 'Dia' : 'Mês'}</th>
              {showSite && <th className="py-1 text-right">Site</th>}
              {showManual && <th className="py-1 text-right">Fora do site</th>}
              <th className="py-1 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {points
              .filter((p) => p.siteCents + p.manualCents > 0)
              .map((p) => (
                <tr key={p.key}>
                  <td className="py-1">{shortLabel(p.key)}</td>
                  {showSite && <td className="py-1 text-right">{formatMoney(p.siteCents)}</td>}
                  {showManual && <td className="py-1 text-right">{formatMoney(p.manualCents)}</td>}
                  <td className="py-1 text-right font-semibold">
                    {formatMoney(p.siteCents + p.manualCents)}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="size-3 rounded-sm" style={{ background: color }} aria-hidden />
      {label}
    </span>
  );
}

/**
 * Ranking com barrinhas (uma série só, sem legenda): nome à esquerda, valor no fim.
 */
export function RankBars({
  rows,
}: {
  rows: { key: string; label: ReactNode; value: number; valueLabel: string; detail?: string }[];
}) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ol className="flex flex-col gap-3">
      {rows.map((row, i) => (
        <li key={row.key} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 text-stone-800">
              <span className="mr-1.5 text-stone-400 tabular-nums">{i + 1}.</span>
              {row.label}
              {row.detail && <span className="ml-1.5 text-stone-500">{row.detail}</span>}
            </span>
            <span className="shrink-0 font-semibold text-stone-900 tabular-nums">
              {row.valueLabel}
            </span>
          </div>
          <div className="h-2 rounded-full bg-stone-100">
            <div
              className="h-2 rounded-full"
              style={{ width: `${Math.max((row.value / max) * 100, 2)}%`, background: SITE_COLOR }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}

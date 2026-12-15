// Períodos dos relatórios e das listas do controle da loja.
// Datas sempre como "AAAA-MM-DD" no horário de Brasília (o mesmo que a API usa).

export const PERIOD_PRESETS = [
  { id: 'hoje', label: 'Hoje' },
  { id: '7-dias', label: '7 dias' },
  { id: '30-dias', label: '30 dias' },
  { id: 'mes', label: 'Este mês' },
  { id: 'mes-passado', label: 'Mês passado' },
  { id: 'ano', label: 'Este ano' },
] as const;

export type PeriodPreset = (typeof PERIOD_PRESETS)[number]['id'];

export type Period = { from: string; to: string };

/** Hoje em Brasília, "AAAA-MM-DD" */
export function todayInBrazil(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now);
}

/** Soma dias a um "AAAA-MM-DD" (negativo volta) */
export function addDays(day: string, amount: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

const lastDayOfMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate(); // month: 1-12

/** O período de cada atalho, contado a partir de hoje */
export function presetPeriod(preset: PeriodPreset, today: string): Period {
  const [year, month] = today.split('-').map(Number) as [number, number];
  const pad = (n: number) => String(n).padStart(2, '0');
  switch (preset) {
    case 'hoje':
      return { from: today, to: today };
    case '7-dias':
      return { from: addDays(today, -6), to: today };
    case '30-dias':
      return { from: addDays(today, -29), to: today };
    case 'mes':
      return { from: `${year}-${pad(month)}-01`, to: today };
    case 'mes-passado': {
      const y = month === 1 ? year - 1 : year;
      const m = month === 1 ? 12 : month - 1;
      return { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${lastDayOfMonth(y, m)}` };
    }
    case 'ano':
      return { from: `${year}-01-01`, to: today };
  }
}

export const isPreset = (value: string | null): value is PeriodPreset =>
  PERIOD_PRESETS.some((p) => p.id === value);

const isDay = (value: string | null): value is string =>
  !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/**
 * Lê o período da URL: ?periodo=mes, ou ?de=2026-12-01&ate=2026-12-15 (personalizado).
 * Sem nada (ou inválido), usa o atalho padrão.
 */
export function periodFromParams(
  params: URLSearchParams,
  fallback: PeriodPreset,
  today: string,
): Period & { preset: PeriodPreset | 'personalizado' } {
  const from = params.get('de');
  const to = params.get('ate');
  if (isDay(from) && isDay(to) && from <= to) return { from, to, preset: 'personalizado' };
  const preset = params.get('periodo');
  const chosen = isPreset(preset) ? preset : fallback;
  return { ...presetPeriod(chosen, today), preset: chosen };
}

/** "2026-12-05" -> "05/12/2026" */
export function formatDay(day: string) {
  const [year, month, date] = day.split('-');
  return `${date}/${month}/${year}`;
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** Rótulo curto do gráfico: dia "05/12" ou mês "dez/26" */
export function shortLabel(key: string) {
  if (key.length === 7) {
    const [year, month] = key.split('-');
    return `${MONTHS[Number(month) - 1]}/${year!.slice(2)}`;
  }
  const [, month, date] = key.split('-');
  return `${date}/${month}`;
}

/** "05/12/2026 a 15/12/2026" (um dia só: "05/12/2026") */
export function formatPeriod({ from, to }: Period) {
  return from === to ? formatDay(from) : `${formatDay(from)} a ${formatDay(to)}`;
}

/** Variação em % (null quando não dá para comparar: antes era zero) */
export function percentChange(current: number, previous: number) {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

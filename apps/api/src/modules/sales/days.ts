import { endOfDay, startOfDay, toDay } from '../coupons/coupons.rules.js';

// Datas do controle da loja: sempre no horário de Brasília.

/** "2026-12-15" -> meio-dia desse dia em Brasília (guardar a data sem risco de virar o dia) */
export const noonOf = (day: string) => new Date(`${day}T12:00:00-03:00`);

/** O período inteiro, do primeiro instante do primeiro dia ao último do último dia. */
export function dayRange(from?: string, to?: string) {
  if (!from && !to) return undefined;
  return {
    ...(from && { gte: startOfDay(from)! }),
    ...(to && { lte: endOfDay(to)! }),
  };
}

/** Data -> "AAAA-MM-DD" em Brasília */
export const dayOf = (date: Date) => toDay(date)!;

/** Soma dias a um "AAAA-MM-DD" */
export function addDays(day: string, amount: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

/** Quantos dias tem o período, contando o primeiro e o último */
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000) + 1;

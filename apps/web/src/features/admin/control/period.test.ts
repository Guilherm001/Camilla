import { describe, expect, it } from 'vitest';
import {
  addDays,
  formatPeriod,
  percentChange,
  periodFromParams,
  presetPeriod,
  shortLabel,
  todayInBrazil,
} from './period';

describe('períodos', () => {
  it('hoje é contado no horário de Brasília', () => {
    // 01:30 do dia 16 em UTC ainda é dia 15 em Brasília
    expect(todayInBrazil(new Date('2026-12-16T01:30:00Z'))).toBe('2026-12-15');
  });

  it('calcula cada atalho', () => {
    const today = '2026-03-10';
    expect(presetPeriod('hoje', today)).toEqual({ from: today, to: today });
    expect(presetPeriod('7-dias', today)).toEqual({ from: '2026-03-04', to: today });
    expect(presetPeriod('30-dias', today)).toEqual({ from: '2026-02-09', to: today });
    expect(presetPeriod('mes', today)).toEqual({ from: '2026-03-01', to: today });
    expect(presetPeriod('mes-passado', today)).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(presetPeriod('mes-passado', '2026-01-15')).toEqual({
      from: '2025-12-01',
      to: '2025-12-31',
    });
    expect(presetPeriod('ano', today)).toEqual({ from: '2026-01-01', to: today });
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('lê o período da URL', () => {
    const today = '2026-12-15';
    const read = (query: string) => periodFromParams(new URLSearchParams(query), 'mes', today);
    expect(read('')).toEqual({ from: '2026-12-01', to: today, preset: 'mes' });
    expect(read('periodo=hoje')).toMatchObject({ from: today, preset: 'hoje' });
    expect(read('de=2026-11-01&ate=2026-11-20')).toEqual({
      from: '2026-11-01',
      to: '2026-11-20',
      preset: 'personalizado',
    });
    // Invertido ou inválido: volta ao padrão
    expect(read('de=2026-11-20&ate=2026-11-01').preset).toBe('mes');
    expect(read('de=ontem&ate=hoje&periodo=xyz').preset).toBe('mes');
  });

  it('formata datas e variações', () => {
    expect(formatPeriod({ from: '2026-12-01', to: '2026-12-15' })).toBe('01/12/2026 a 15/12/2026');
    expect(formatPeriod({ from: '2026-12-01', to: '2026-12-01' })).toBe('01/12/2026');
    expect(shortLabel('2026-12-05')).toBe('05/12');
    expect(shortLabel('2026-12')).toBe('dez/26');
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(50, 100)).toBe(-50);
    expect(percentChange(10, 0)).toBeNull();
  });
});

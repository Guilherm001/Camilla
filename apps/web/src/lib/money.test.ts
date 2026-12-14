import { describe, expect, it } from 'vitest';
import { centsToInput, formatMoney, parseMoney } from './money';

describe('parseMoney', () => {
  it.each([
    ['49,90', 4990],
    ['49,9', 4990],
    ['49', 4900],
    ['0,99', 99],
    ['1.234,56', 123456],
    ['1.234', 123400],
    ['49.90', 4990],
    ['R$ 49,90', 4990],
    [' 12,30 ', 1230],
    ['0,10', 10], // 0.1 em ponto flutuante daria problema; aqui não
  ])('"%s" -> %i centavos', (text, cents) => {
    expect(parseMoney(text)).toBe(cents);
  });

  it.each(['', 'abc', '49,999', '-10', '12,34,56', '1.23.4', ',50', '49,'])(
    'recusa "%s"',
    (text) => {
      expect(parseMoney(text)).toBeNull();
    },
  );
});

describe('centsToInput', () => {
  it('formata centavos para o campo', () => {
    expect(centsToInput(4990)).toBe('49,90');
    expect(centsToInput(5)).toBe('0,05');
    expect(centsToInput(123456)).toBe('1234,56');
    expect(centsToInput(null)).toBe('');
  });

  it('ida e volta não perde centavos', () => {
    for (const cents of [1, 10, 99, 100, 4990, 123456]) {
      expect(parseMoney(centsToInput(cents))).toBe(cents);
    }
  });
});

describe('formatMoney', () => {
  it('usa o formato brasileiro', () => {
    // O Intl usa um espaço especial (não separável) depois do "R$"
    expect(formatMoney(4990).replace(/\s/g, ' ')).toBe('R$ 49,90');
  });
});

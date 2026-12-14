import { describe, expect, it } from 'vitest';
import type { PublicVariant } from '@loja/shared';
import {
  findSelectedVariant,
  getOptionGroups,
  initialSelection,
  isOptionInStock,
  selectOption,
} from './variant-picker';

let n = 0;
const variant = (
  color: string | null,
  size: string | null,
  inStock = true,
  model: string | null = null,
): PublicVariant => ({ id: `v${++n}`, color, size, model, inStock, lowStock: false });

// Anel: Dourado 16 e 18 (18 esgotado), Prateado só 16
const ring = [variant('Dourado', '16'), variant('Dourado', '18', false), variant('Prateado', '16')];

describe('getOptionGroups', () => {
  it('monta os grupos só com os atributos usados, sem repetir', () => {
    expect(getOptionGroups(ring)).toEqual([
      { key: 'color', label: 'Cor', values: ['Dourado', 'Prateado'] },
      { key: 'size', label: 'Tamanho', values: ['16', '18'] },
    ]);
  });

  it('produto sem atributos não tem grupos', () => {
    expect(getOptionGroups([variant(null, null)])).toEqual([]);
  });
});

describe('initialSelection', () => {
  it('já escolhe os grupos que têm uma opção só', () => {
    const groups = getOptionGroups([variant('Dourado', '16'), variant('Dourado', '18')]);
    expect(initialSelection(groups)).toEqual({ color: 'Dourado' });
  });
});

describe('isOptionInStock', () => {
  it('considera o que já foi escolhido nos outros grupos', () => {
    expect(isOptionInStock(ring, {}, 'size', '18')).toBe(false); // nenhum 18 com estoque
    expect(isOptionInStock(ring, { color: 'Dourado' }, 'size', '16')).toBe(true);
    expect(isOptionInStock(ring, { size: '18' }, 'color', 'Prateado')).toBe(false);
    // O próprio grupo é ignorado: dá para trocar de cor mesmo com uma cor marcada
    expect(isOptionInStock(ring, { color: 'Dourado' }, 'color', 'Prateado')).toBe(true);
  });
});

describe('selectOption', () => {
  it('desfaz escolhas que não combinam com a nova', () => {
    // Dourado/18 existe; trocar para Prateado (que não tem 18) desmarca o tamanho
    expect(selectOption(ring, { color: 'Dourado', size: '18' }, 'color', 'Prateado')).toEqual({
      color: 'Prateado',
    });
    expect(selectOption(ring, { color: 'Dourado', size: '16' }, 'color', 'Prateado')).toEqual({
      color: 'Prateado',
      size: '16',
    });
  });
});

describe('findSelectedVariant', () => {
  const groups = getOptionGroups(ring);

  it('só devolve a variação quando todos os grupos foram escolhidos', () => {
    expect(findSelectedVariant(ring, groups, { color: 'Dourado' })).toBeNull();
    expect(findSelectedVariant(ring, groups, { color: 'Dourado', size: '18' })).toBe(ring[1]);
  });

  it('produto de variação única já vem escolhido', () => {
    const single = [variant(null, null)];
    expect(findSelectedVariant(single, getOptionGroups(single), {})).toBe(single[0]);
  });
});

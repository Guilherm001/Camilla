import { describe, expect, it } from 'vitest';
import type { AdminProduct } from '@loja/shared';
import { toCopyValues } from './product-form';

const product: AdminProduct = {
  id: 'p1',
  name: 'Brinco Gota',
  slug: 'brinco-gota',
  description: 'Brinco lindo.',
  priceCents: 4990,
  promoPriceCents: 3990,
  weightGrams: 30,
  isActive: true,
  isFeatured: true,
  categoryId: 'c1',
  collectionIds: ['natal'],
  variants: [
    {
      id: 'v1',
      sku: 'BRI-GOT-DOUR',
      color: 'Dourado',
      size: null,
      model: 'Pequeno',
      stock: 7,
      isActive: true,
    },
    {
      id: 'v2',
      sku: 'BRI-GOT-PRAT',
      color: 'Prata',
      size: null,
      model: null,
      stock: 2,
      isActive: false,
    },
  ],
  images: [{ id: 'i1', url: '/uploads/a.webp', alt: null }],
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

describe('duplicar produto', () => {
  it('copia os dados, mas não estoque, códigos, ids nem destaque; começa inativo', () => {
    const copy = toCopyValues(product);
    expect(copy).toMatchObject({
      name: 'Brinco Gota (cópia)',
      description: 'Brinco lindo.',
      price: '49,90',
      promoPrice: '39,90',
      categoryId: 'c1',
      collectionIds: ['natal'],
      weight: '30',
      isActive: false,
      isFeatured: false,
    });
    expect(copy.variants).toEqual([
      { color: 'Dourado', size: '', model: 'Pequeno', stock: '0', sku: '', isActive: true },
      { color: 'Prata', size: '', model: '', stock: '0', sku: '', isActive: false },
    ]);
  });

  it('nome longo não passa do limite', () => {
    expect(toCopyValues({ ...product, name: 'x'.repeat(120) }).name).toHaveLength(120);
  });
});

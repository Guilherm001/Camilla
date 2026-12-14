import { z } from 'zod';
import { cepSchema } from './address.js';
import { cartSchema } from './cart.js';

// ---------------------------------------------------------------------------
// Cotação de frete: o CEP de destino e os itens da sacola.
// O peso e o valor vêm do banco (nunca do navegador).
// ---------------------------------------------------------------------------

export const shippingQuoteSchema = z.object({
  cep: cepSchema,
  items: cartSchema.shape.items.min(1, 'Sua sacola está vazia'),
});

export type ShippingQuoteInput = z.input<typeof shippingQuoteSchema>;
export type ShippingQuoteData = z.output<typeof shippingQuoteSchema>;

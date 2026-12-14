import { z } from 'zod';

/** Filtros da lista de clientes do admin: ?search=maria&page=2 */
export const customerListQuerySchema = z.object({
  search: z.string().trim().max(100).optional().catch(undefined), // nome ou e-mail
  page: z.coerce.number().int().min(1).max(1000).catch(1),
  pageSize: z.coerce.number().int().min(1).max(100).catch(20),
});

// Filtros que o front envia: todos opcionais (a API completa com os valores padrão)
export type CustomerListQuery = Partial<z.output<typeof customerListQuerySchema>>;

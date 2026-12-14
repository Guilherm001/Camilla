import type { AdminCustomer, Paginated, customerListQuerySchema } from '@loja/shared';
import type { z } from 'zod';
import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { paginate } from '../products/products.service.js';

type CustomerListQuery = z.output<typeof customerListQuerySchema>;

/**
 * "52998224725" -> "***.982.247-**"
 * O admin consegue conferir o CPF com o cliente sem que o número inteiro
 * fique exposto na tela (é o mesmo padrão usado em sites do governo).
 */
export function maskCpf(cpf: string) {
  return `***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**`;
}

// Só o que a lista mostra. Repare que passwordHash e birthDate nem são buscados.
const customerSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  cpf: true,
  createdAt: true,
  _count: { select: { addresses: true } },
  addresses: { where: { isDefault: true }, select: { city: true, state: true }, take: 1 },
} satisfies Prisma.UserSelect;

type CustomerRow = Prisma.UserGetPayload<{ select: typeof customerSelect }>;

function toAdminCustomer(row: CustomerRow): AdminCustomer {
  const address = row.addresses[0];
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    cpfMasked: row.cpf ? maskCpf(row.cpf) : null,
    city: address ? `${address.city} - ${address.state}` : null,
    addressCount: row._count.addresses,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Clientes (perfil CUSTOMER) que não excluíram a conta, dos mais novos para os mais antigos. */
export async function listCustomers(query: CustomerListQuery): Promise<Paginated<AdminCustomer>> {
  const where: Prisma.UserWhereInput = {
    role: 'CUSTOMER',
    deletedAt: null,
    ...(query.search && {
      OR: [
        { name: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
      ],
    }),
  };

  const [total, rows] = await prisma.$transaction([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: customerSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);

  return paginate(rows.map(toAdminCustomer), total, query.page, query.pageSize);
}

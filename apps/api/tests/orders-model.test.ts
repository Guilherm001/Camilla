import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_PASSWORD, loggedAgent, prisma, resetDatabase } from './helpers.js';

// Regras do modelo de pedidos (passo 1 da etapa 2). Os pedidos são criados direto
// no banco aqui; a rota de checkout chega no passo 4.

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

async function createCatalog() {
  const category = await prisma.category.create({ data: { name: 'Anéis', slug: 'aneis' } });
  return prisma.product.create({
    data: {
      name: 'Anel Solitário',
      slug: 'anel-solitario',
      description: 'Anel com zircônia.',
      priceCents: 4990,
      salePriceCents: 4990,
      categoryId: category.id,
      variants: {
        create: [
          { sku: 'ANE-SOL-DOUR', color: 'Dourado', stock: 5 },
          { sku: 'ANE-SOL-PRAT', color: 'Prateado', stock: 5 },
        ],
      },
    },
    include: { variants: { orderBy: { sku: 'asc' } } },
  });
}

type Product = Awaited<ReturnType<typeof createCatalog>>;

function createOrder(userId: string, product: Product, variantIndex = 0) {
  const variant = product.variants[variantIndex]!;
  return prisma.order.create({
    data: {
      userId,
      subtotalCents: 4990,
      shippingCents: 1500,
      totalCents: 6490,
      customerName: 'Maria Silva',
      customerEmail: 'maria@exemplo.com',
      customerCpf: '52998224725',
      shipCep: '01310100',
      shipStreet: 'Avenida Paulista',
      shipNumber: '1000',
      shipDistrict: 'Bela Vista',
      shipCity: 'São Paulo',
      shipState: 'SP',
      items: {
        create: {
          productId: product.id,
          variantId: variant.id,
          productName: product.name,
          variantLabel: variant.color,
          sku: variant.sku,
          unitPriceCents: 4990,
          quantity: 1,
          totalCents: 4990,
        },
      },
    },
    include: { items: true },
  });
}

describe('modelo de pedidos', () => {
  it('numera os pedidos a partir de 1001, em sequência', async () => {
    const { user } = await loggedAgent('maria@exemplo.com');
    const product = await createCatalog();
    const first = await createOrder(user.id, product);
    const second = await createOrder(user.id, product);

    expect(first.number).toBeGreaterThanOrEqual(1001);
    expect(second.number).toBe(first.number + 1);
    expect(first.status).toBe('AWAITING_PAYMENT');
  });

  it('produto já vendido não pode ser excluído (o admin o desativa)', async () => {
    const { user } = await loggedAgent('maria@exemplo.com');
    const { agent: admin } = await loggedAgent('admin@exemplo.com', 'ADMIN');
    const product = await createCatalog();
    await createOrder(user.id, product);

    const res = await admin.delete(`/api/admin/products/${product.id}`);

    expect(res.status).toBe(409);
    expect(res.body.error.message).toContain('já foi vendido');
    expect(await prisma.product.count()).toBe(1);
  });

  it('remover uma variação vendida mantém o item do pedido com a cópia dos dados', async () => {
    const { user } = await loggedAgent('maria@exemplo.com');
    const { agent: admin } = await loggedAgent('admin@exemplo.com', 'ADMIN');
    const product = await createCatalog();
    const order = await createOrder(user.id, product, 0); // vendeu a Dourado

    // O admin edita o produto deixando só a variação Prateado
    const prateado = product.variants[1]!;
    const res = await admin.put(`/api/admin/products/${product.id}`).send({
      name: product.name,
      description: product.description,
      priceCents: 5990,
      categoryId: product.categoryId,
      variants: [{ id: prateado.id, color: 'Prateado', stock: 5 }],
    });
    expect(res.status).toBe(200);

    const item = await prisma.orderItem.findUniqueOrThrow({ where: { id: order.items[0]!.id } });
    expect(item).toMatchObject({
      variantId: null, // a variação não existe mais...
      variantLabel: 'Dourado', // ...mas o pedido lembra o que foi vendido
      sku: 'ANE-SOL-DOUR',
      unitPriceCents: 4990, // e o preço da época, não o novo (59,90)
    });
  });

  it('excluir a conta anonimiza o cadastro, mas o pedido continua existindo', async () => {
    const { agent, user } = await loggedAgent('maria@exemplo.com');
    const product = await createCatalog();
    const order = await createOrder(user.id, product);

    const res = await agent.delete('/api/me').send({ currentPassword: DEFAULT_PASSWORD });
    expect(res.status).toBe(204);

    const saved = await prisma.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { user: true },
    });
    expect(saved.user.deletedAt).not.toBeNull();
    expect(saved.user.email).not.toBe('maria@exemplo.com');
    expect(saved.customerName).toBe('Maria Silva'); // cópia guardada por obrigação fiscal
  });
});

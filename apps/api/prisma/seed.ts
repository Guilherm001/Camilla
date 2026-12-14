/**
 * Seed: popula o banco com dados de exemplo para desenvolvimento.
 * Rode com `npm run db:seed` (na raiz). Pode rodar várias vezes sem duplicar nada:
 * o que já existe (pelo e-mail ou pelo slug) é mantido como está.
 *
 * Em PRODUÇÃO (NODE_ENV=production) cria só o admin: nada de cliente com senha
 * conhecida nem produtos de mentira na loja de verdade.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { hash } from '@node-rs/argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { passwordSchema } from '@loja/shared';
import { PrismaClient } from '../src/generated/prisma/client.js';

const { DATABASE_URL, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = process.env;
if (!DATABASE_URL || !SEED_ADMIN_EMAIL || !SEED_ADMIN_PASSWORD) {
  throw new Error('Defina DATABASE_URL, SEED_ADMIN_EMAIL e SEED_ADMIN_PASSWORD no apps/api/.env');
}

const isProduction = process.env.NODE_ENV === 'production';
const EXAMPLE_ADMIN_PASSWORD = 'Admin@12345';

// A senha do admin segue as mesmas regras do cadastro; em produção, não pode ser a de exemplo.
if (!passwordSchema.safeParse(SEED_ADMIN_PASSWORD).success) {
  throw new Error('SEED_ADMIN_PASSWORD fraca: use 8+ caracteres, com letras e números');
}
if (isProduction && SEED_ADMIN_PASSWORD === EXAMPLE_ADMIN_PASSWORD) {
  throw new Error('Em produção, troque a SEED_ADMIN_PASSWORD de exemplo por uma senha forte');
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) });

// ---------------------------------------------------------------------------
// Dados de exemplo
// ---------------------------------------------------------------------------

const categories = [
  { name: 'Colares', slug: 'colares' },
  { name: 'Brincos', slug: 'brincos' },
  { name: 'Pulseiras', slug: 'pulseiras' },
  { name: 'Anéis', slug: 'aneis' },
] as const;

type CategorySlug = (typeof categories)[number]['slug'];

type SeedVariant = { color?: string; size?: string; model?: string; stock: number };

type SeedProduct = {
  name: string;
  slug: string;
  category: CategorySlug;
  description: string;
  priceCents: number;
  promoPriceCents?: number;
  skuPrefix: string;
  variants: SeedVariant[];
};

/** Gera todas as combinações de cores x tamanhos com o mesmo estoque. */
function combine(colors: string[], sizes: string[], stock: number): SeedVariant[] {
  return colors.flatMap((color) => sizes.map((size) => ({ color, size, stock })));
}

const products: SeedProduct[] = [
  // Colares
  {
    name: 'Colar Pérola Clássico',
    slug: 'colar-perola-classico',
    category: 'colares',
    description:
      'Colar delicado com pérolas sintéticas e fecho banhado. Perfeito para o dia a dia.',
    priceCents: 8990,
    promoPriceCents: 6990,
    skuPrefix: 'COL-PER',
    variants: combine(['Dourado', 'Prateado'], ['40 cm', '45 cm'], 8),
  },
  {
    name: 'Choker Coração',
    slug: 'choker-coracao',
    category: 'colares',
    description: 'Choker com pingente de coração vazado. Ajustável com extensor.',
    priceCents: 4990,
    skuPrefix: 'COL-CHO',
    variants: [
      { color: 'Dourado', stock: 12 },
      { color: 'Prateado', stock: 10 },
      { color: 'Rosé', stock: 6 },
    ],
  },
  {
    name: 'Colar Ponto de Luz',
    slug: 'colar-ponto-de-luz',
    category: 'colares',
    description: 'Corrente fina com zircônia única. Elegante e minimalista.',
    priceCents: 5990,
    skuPrefix: 'COL-PDL',
    variants: [{ stock: 20 }], // produto sem variações: uma variante "padrão"
  },
  // Brincos
  {
    name: 'Brinco Argola Lisa',
    slug: 'brinco-argola-lisa',
    category: 'brincos',
    description: 'Argola lisa com acabamento polido. Leve e confortável.',
    priceCents: 3990,
    skuPrefix: 'BRI-ARG',
    variants: combine(['Dourado', 'Prateado'], ['P', 'M', 'G'], 10),
  },
  {
    name: 'Brinco Gota Cristal',
    slug: 'brinco-gota-cristal',
    category: 'brincos',
    description: 'Brinco em formato de gota com cristal lapidado. Ideal para festas.',
    priceCents: 6990,
    promoPriceCents: 5490,
    skuPrefix: 'BRI-GOT',
    variants: [
      { color: 'Cristal', stock: 7 },
      { color: 'Rosa', stock: 5 },
      { color: 'Azul', stock: 0 }, // esgotado, para testar a vitrine
    ],
  },
  {
    name: 'Kit Brincos Mini',
    slug: 'kit-brincos-mini',
    category: 'brincos',
    description: 'Kit com 3 pares de brincos pequenos para combinar.',
    priceCents: 4590,
    skuPrefix: 'BRI-KIT',
    variants: [
      { model: 'Estrelas', stock: 9 },
      { model: 'Corações', stock: 11 },
      { model: 'Pérolas', stock: 4 },
    ],
  },
  // Pulseiras
  {
    name: 'Pulseira Elos',
    slug: 'pulseira-elos',
    category: 'pulseiras',
    description: 'Pulseira de elos médios com fecho lagosta.',
    priceCents: 5490,
    skuPrefix: 'PUL-ELO',
    variants: combine(['Dourado', 'Prateado'], ['17 cm', '19 cm'], 6),
  },
  {
    name: 'Bracelete Liso',
    slug: 'bracelete-liso',
    category: 'pulseiras',
    description: 'Bracelete rígido aberto, ajustável ao pulso.',
    priceCents: 6490,
    skuPrefix: 'PUL-BRA',
    variants: [
      { color: 'Dourado', stock: 8 },
      { color: 'Prateado', stock: 8 },
    ],
  },
  {
    name: 'Pulseira de Miçangas',
    slug: 'pulseira-micangas',
    category: 'pulseiras',
    description: 'Pulseira elástica de miçangas coloridas. Divertida e cheia de cor.',
    priceCents: 2990,
    promoPriceCents: 2490,
    skuPrefix: 'PUL-MIC',
    variants: [
      { model: 'Candy', stock: 15 },
      { model: 'Tons Pastel', stock: 12 },
      { model: 'Arco-íris', stock: 10 },
    ],
  },
  // Anéis
  {
    name: 'Anel Solitário',
    slug: 'anel-solitario',
    category: 'aneis',
    description: 'Anel com zircônia central em garras. Clássico e delicado.',
    priceCents: 4990,
    skuPrefix: 'ANE-SOL',
    variants: combine(['Dourado', 'Prateado'], ['14', '16', '18', '20'], 4),
  },
  {
    name: 'Anel Trio Empilhável',
    slug: 'anel-trio-empilhavel',
    category: 'aneis',
    description: 'Conjunto com 3 anéis finos para usar juntos ou separados.',
    priceCents: 5990,
    skuPrefix: 'ANE-TRI',
    variants: combine(['Dourado'], ['14', '16', '18'], 5),
  },
  {
    name: 'Anel Ajustável Folhas',
    slug: 'anel-ajustavel-folhas',
    category: 'aneis',
    description: 'Anel aberto com detalhe de folhas. Tamanho ajustável.',
    priceCents: 3990,
    skuPrefix: 'ANE-FOL',
    variants: [
      { color: 'Dourado', model: 'Folhas', stock: 10 },
      { color: 'Dourado', model: 'Flores', stock: 3 },
    ],
  },
];

// ---------------------------------------------------------------------------
// Imagens de exemplo (SVG simples gerado aqui, salvo em apps/api/uploads/seed)
// ---------------------------------------------------------------------------

const uploadsSeedDir = new URL('../uploads/seed/', import.meta.url);

function escapeXml(text: string) {
  return text.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function placeholderSvg(title: string, variant: number) {
  const backgrounds = ['#fbe4ec', '#f8d3df', '#fdf0f4'];
  const bg = backgrounds[variant % backgrounds.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <rect width="800" height="800" fill="${bg}"/>
  <circle cx="400" cy="340" r="150" fill="none" stroke="#d4708f" stroke-width="10"/>
  <text x="400" y="372" font-family="Georgia, serif" font-size="96" fill="#d4708f" text-anchor="middle">MA</text>
  <text x="400" y="600" font-family="Arial, sans-serif" font-size="40" fill="#7a3a52" text-anchor="middle">${escapeXml(title)}</text>
  <text x="400" y="650" font-family="Arial, sans-serif" font-size="26" fill="#b06582" text-anchor="middle">foto ${variant + 1}</text>
</svg>`;
}

function createPlaceholderImages(product: SeedProduct) {
  mkdirSync(uploadsSeedDir, { recursive: true });
  return [0, 1].map((i) => {
    const fileName = `${product.slug}-${i + 1}.svg`;
    writeFileSync(new URL(fileName, uploadsSeedDir), placeholderSvg(product.name, i));
    return {
      url: `/uploads/seed/${fileName}`,
      alt: `${product.name} - foto ${i + 1}`,
      position: i,
    };
  });
}

/** Monta um SKU legível: COL-PER-DOU-40CM */
function buildSku(prefix: string, v: SeedVariant) {
  const parts = [v.color, v.model, v.size]
    .filter((p): p is string => Boolean(p))
    .map((p) =>
      p
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 4)
        .toUpperCase(),
    );
  return [prefix, ...parts].join('-') || prefix;
}

// ---------------------------------------------------------------------------

async function main() {
  // 1. Admin (a senha é guardada só como hash argon2, nunca em texto puro)
  const admin = await prisma.user.upsert({
    where: { email: SEED_ADMIN_EMAIL! },
    update: {},
    create: {
      name: 'Administrador',
      email: SEED_ADMIN_EMAIL!,
      passwordHash: await hash(SEED_ADMIN_PASSWORD!),
      role: 'ADMIN',
    },
  });
  console.log(`👤 Admin: ${admin.email}`);

  if (isProduction) {
    console.log('ℹ️  Produção: dados de exemplo (cliente e produtos) não foram criados');
    return;
  }

  // 2. Um cliente de exemplo, para a lista de clientes do admin não ficar vazia
  await prisma.user.upsert({
    where: { email: 'cliente@exemplo.com' },
    update: {},
    create: {
      name: 'Cliente Exemplo',
      email: 'cliente@exemplo.com',
      passwordHash: await hash('Cliente@12345'),
      phone: '11987654321',
      addresses: {
        create: {
          label: 'Casa',
          cep: '01310100',
          street: 'Avenida Paulista',
          number: '1000',
          district: 'Bela Vista',
          city: 'São Paulo',
          state: 'SP',
          isDefault: true,
        },
      },
    },
  });
  console.log('👤 Cliente de exemplo: cliente@exemplo.com (senha: Cliente@12345)');

  // 3. Categorias
  const categoryIds = new Map<string, string>();
  for (const c of categories) {
    const category = await prisma.category.upsert({
      where: { slug: c.slug },
      update: {},
      create: c,
    });
    categoryIds.set(c.slug, category.id);
  }
  console.log(`🏷️  ${categories.length} categorias`);

  // 4. Produtos com variantes e fotos
  for (const p of products) {
    await prisma.product.upsert({
      where: { slug: p.slug },
      update: {},
      create: {
        name: p.name,
        slug: p.slug,
        description: p.description,
        priceCents: p.priceCents,
        promoPriceCents: p.promoPriceCents,
        salePriceCents: p.promoPriceCents ?? p.priceCents,
        categoryId: categoryIds.get(p.category)!,
        variants: {
          create: p.variants.map((v) => ({ ...v, sku: buildSku(p.skuPrefix, v) })),
        },
        images: { create: createPlaceholderImages(p) },
      },
    });
  }
  console.log(`💍 ${products.length} produtos`);
}

main()
  .then(() => console.log('✅ Seed concluído'))
  .catch((error) => {
    console.error('❌ Erro no seed:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "featuredPosition" INTEGER;

-- Mantém a ordem que a loja já mostrava: categorias em ordem alfabética,
-- destaques do mais recentemente editado para o mais antigo.
UPDATE "Category" AS c SET "position" = o.n
FROM (SELECT "id", ROW_NUMBER() OVER (ORDER BY "name") AS n FROM "Category") AS o
WHERE c."id" = o."id";

UPDATE "Product" AS p SET "featuredPosition" = o.n
FROM (
  SELECT "id", ROW_NUMBER() OVER (ORDER BY "updatedAt" DESC, "id") AS n
  FROM "Product" WHERE "isFeatured" = true
) AS o
WHERE p."id" = o."id";

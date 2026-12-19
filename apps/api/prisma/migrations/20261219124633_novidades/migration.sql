-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "newArrivalPosition" INTEGER;

-- A seção "Novidades" começa igual ao que a loja mostrava: as 8 peças ativas
-- cadastradas mais recentemente, nessa ordem.
UPDATE "Product" AS p
SET "newArrivalPosition" = ranked.position
FROM (
  SELECT "id", ROW_NUMBER() OVER (ORDER BY "createdAt" DESC, "id" ASC) AS position
  FROM "Product"
  WHERE "isActive" = true
  ORDER BY "createdAt" DESC, "id" ASC
  LIMIT 8
) AS ranked
WHERE p."id" = ranked."id";

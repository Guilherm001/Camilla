-- Preço de venda (promoção ou preço normal), usado para ordenar a vitrine por preço.
-- Em 3 passos, porque a tabela já tem produtos:
-- 1) cria a coluna aceitando vazio
ALTER TABLE "Product" ADD COLUMN "salePriceCents" INTEGER;

-- 2) preenche os produtos que já existem
UPDATE "Product" SET "salePriceCents" = COALESCE("promoPriceCents", "priceCents");

-- 3) agora sim torna obrigatória
ALTER TABLE "Product" ALTER COLUMN "salePriceCents" SET NOT NULL;

-- CreateIndex
CREATE INDEX "Product_isActive_salePriceCents_idx" ON "Product"("isActive", "salePriceCents");

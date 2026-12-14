-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "shippingDaysMax" INTEGER,
ADD COLUMN     "shippingDaysMin" INTEGER,
ADD COLUMN     "shippingService" TEXT;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "weightGrams" INTEGER NOT NULL DEFAULT 50;

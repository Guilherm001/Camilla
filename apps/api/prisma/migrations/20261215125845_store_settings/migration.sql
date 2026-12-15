-- CreateTable
CREATE TABLE "StoreSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "freeShippingEnabled" BOOLEAN NOT NULL DEFAULT true,
    "freeShippingFromCents" INTEGER NOT NULL DEFAULT 19900,
    "flatShippingCents" INTEGER NOT NULL DEFAULT 1500,
    "localDeliveryEnabled" BOOLEAN NOT NULL DEFAULT false,
    "localDeliveryCities" JSONB NOT NULL DEFAULT '[]',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoreSettings_pkey" PRIMARY KEY ("id")
);

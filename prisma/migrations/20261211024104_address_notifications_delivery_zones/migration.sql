-- AlterTable
ALTER TABLE "addresses" ADD COLUMN     "label" TEXT;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "notifySms" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyWhatsapp" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "delivery_zones" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "province" TEXT NOT NULL,
    "municipalities" JSONB NOT NULL,
    "districts" JSONB NOT NULL,
    "baseFeeAOA" DECIMAL(12,2) NOT NULL,
    "estimatedDeliveryTime" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "delivery_zones_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "delivery_zones_province_isActive_idx" ON "delivery_zones"("province", "isActive");

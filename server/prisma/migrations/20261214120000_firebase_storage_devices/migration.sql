CREATE TYPE "DevicePlatform" AS ENUM ('ANDROID', 'IOS', 'WEB');
CREATE TYPE "NotificationDeliveryStatus" AS ENUM ('PENDING', 'ACCEPTED', 'FAILED', 'INVALID_TOKEN');

ALTER TABLE "MaterialFile"
  ADD COLUMN "bucket" TEXT,
  ADD COLUMN "objectPath" TEXT,
  ADD COLUMN "uploadedById" TEXT;

CREATE INDEX "MaterialFile_storageProvider_idx" ON "MaterialFile"("storageProvider");

ALTER TABLE "NotificationRecipient"
  ADD COLUMN "deliveryStatus" "NotificationDeliveryStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "deliveryError" TEXT,
  ADD COLUMN "acceptedAt" TIMESTAMP(3);

CREATE INDEX "NotificationRecipient_deliveryStatus_idx" ON "NotificationRecipient"("deliveryStatus");

CREATE TABLE "DeviceRegistration" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "token" TEXT NOT NULL,
  "platform" "DevicePlatform" NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DeviceRegistration_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DeviceRegistration_token_key" ON "DeviceRegistration"("token");
CREATE INDEX "DeviceRegistration_userId_isActive_idx" ON "DeviceRegistration"("userId", "isActive");
ALTER TABLE "DeviceRegistration" ADD CONSTRAINT "DeviceRegistration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

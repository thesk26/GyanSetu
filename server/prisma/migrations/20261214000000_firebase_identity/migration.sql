ALTER TABLE "User"
  ADD COLUMN "firebaseUid" TEXT,
  ADD COLUMN "firebaseEmailVerified" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "User" ALTER COLUMN "passwordHash" DROP NOT NULL;

CREATE UNIQUE INDEX "User_firebaseUid_key" ON "User"("firebaseUid");

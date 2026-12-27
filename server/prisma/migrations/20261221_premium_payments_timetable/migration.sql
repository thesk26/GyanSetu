-- Adds only the premium, payment and timetable objects

CREATE TYPE "PaymentGateway" AS ENUM ('RAZORPAY', 'OTHER');

CREATE TYPE "PaymentStatus" AS ENUM ('CREATED', 'AUTHORIZED', 'PENDING', 'CAPTURED', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED', 'CANCELLED');

CREATE TYPE "RefundStatus" AS ENUM ('REQUESTED', 'PROCESSING', 'PROCESSED', 'FAILED', 'CANCELLED');

CREATE TYPE "TimetableClassType" AS ENUM ('LECTURE', 'PRACTICAL', 'TUTORIAL', 'OTHER');

CREATE TYPE "TimetableStatus" AS ENUM ('SCHEDULED', 'CANCELLED', 'RESCHEDULED');

CREATE TABLE "PremiumPackage" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "collegeId" TEXT,
    "subjectOfferingId" TEXT,
    "amountPaise" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "durationDays" INTEGER NOT NULL DEFAULT 365,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PremiumPackage_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PaymentOrder" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "collegeId" TEXT NOT NULL,
    "packageId" TEXT NOT NULL,
    "gateway" "PaymentGateway" NOT NULL DEFAULT 'RAZORPAY',
    "gatewayOrderId" TEXT NOT NULL,
    "gatewayReceipt" TEXT,
    "amountPaise" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" "PaymentStatus" NOT NULL DEFAULT 'CREATED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentOrder_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "collegeId" TEXT NOT NULL,
    "packageId" TEXT NOT NULL,
    "gateway" "PaymentGateway" NOT NULL DEFAULT 'RAZORPAY',
    "gatewayPaymentId" TEXT NOT NULL,
    "gatewaySignature" TEXT,
    "amountPaise" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "paidAt" TIMESTAMP(3),
    "rawReference" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PremiumEntitlement" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "collegeId" TEXT NOT NULL,
    "packageId" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PremiumEntitlement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PaymentWebhookEvent" (
    "id" TEXT NOT NULL,
    "gateway" "PaymentGateway" NOT NULL DEFAULT 'RAZORPAY',
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "processedAt" TIMESTAMP(3),
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentWebhookEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Refund" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "gatewayRefundId" TEXT,
    "amountPaise" INTEGER NOT NULL,
    "status" "RefundStatus" NOT NULL DEFAULT 'REQUESTED',
    "requestedById" TEXT,
    "reason" TEXT,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Refund_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TimetableEntry" (
    "id" TEXT NOT NULL,
    "collegeId" TEXT NOT NULL,
    "collegeBranchId" TEXT NOT NULL,
    "semesterId" TEXT NOT NULL,
    "divisionId" TEXT,
    "subjectOfferingId" TEXT NOT NULL,
    "facultyUserId" TEXT,
    "facultyName" TEXT,
    "room" TEXT,
    "practicalBatch" TEXT,
    "classType" "TimetableClassType" NOT NULL DEFAULT 'LECTURE',
    "status" "TimetableStatus" NOT NULL DEFAULT 'SCHEDULED',
    "date" TIMESTAMP(3) NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "rescheduledFrom" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TimetableEntry_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TimetableReminder" (
    "id" TEXT NOT NULL,
    "timetableId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reminderKey" TEXT NOT NULL,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "sentAt" TIMESTAMP(3),
    "status" "NotificationDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TimetableReminder_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PremiumPackage_collegeId_isActive_idx" ON "PremiumPackage"("collegeId", "isActive");

CREATE INDEX "PremiumPackage_subjectOfferingId_isActive_idx" ON "PremiumPackage"("subjectOfferingId", "isActive");

CREATE UNIQUE INDEX "PaymentOrder_gatewayOrderId_key" ON "PaymentOrder"("gatewayOrderId");

CREATE INDEX "PaymentOrder_userId_createdAt_idx" ON "PaymentOrder"("userId", "createdAt");

CREATE INDEX "PaymentOrder_collegeId_status_idx" ON "PaymentOrder"("collegeId", "status");

CREATE INDEX "PaymentOrder_gatewayOrderId_idx" ON "PaymentOrder"("gatewayOrderId");

CREATE UNIQUE INDEX "Payment_orderId_key" ON "Payment"("orderId");

CREATE UNIQUE INDEX "Payment_gatewayPaymentId_key" ON "Payment"("gatewayPaymentId");

CREATE INDEX "Payment_userId_createdAt_idx" ON "Payment"("userId", "createdAt");

CREATE INDEX "Payment_collegeId_status_idx" ON "Payment"("collegeId", "status");

CREATE UNIQUE INDEX "PremiumEntitlement_paymentId_key" ON "PremiumEntitlement"("paymentId");

CREATE INDEX "PremiumEntitlement_userId_isActive_expiresAt_idx" ON "PremiumEntitlement"("userId", "isActive", "expiresAt");

CREATE INDEX "PremiumEntitlement_collegeId_isActive_idx" ON "PremiumEntitlement"("collegeId", "isActive");

CREATE UNIQUE INDEX "PaymentWebhookEvent_eventId_key" ON "PaymentWebhookEvent"("eventId");

CREATE UNIQUE INDEX "Refund_paymentId_key" ON "Refund"("paymentId");

CREATE UNIQUE INDEX "Refund_gatewayRefundId_key" ON "Refund"("gatewayRefundId");

CREATE INDEX "Refund_orderId_status_idx" ON "Refund"("orderId", "status");

CREATE INDEX "TimetableEntry_collegeId_date_status_idx" ON "TimetableEntry"("collegeId", "date", "status");

CREATE INDEX "TimetableEntry_collegeBranchId_semesterId_date_idx" ON "TimetableEntry"("collegeBranchId", "semesterId", "date");

CREATE INDEX "TimetableEntry_facultyUserId_date_idx" ON "TimetableEntry"("facultyUserId", "date");

CREATE INDEX "TimetableEntry_divisionId_date_idx" ON "TimetableEntry"("divisionId", "date");

CREATE INDEX "TimetableReminder_scheduledAt_status_idx" ON "TimetableReminder"("scheduledAt", "status");

CREATE INDEX "TimetableReminder_userId_status_idx" ON "TimetableReminder"("userId", "status");

CREATE UNIQUE INDEX "TimetableReminder_reminderKey_key" ON "TimetableReminder"("reminderKey");

ALTER TABLE "PremiumPackage" ADD CONSTRAINT "PremiumPackage_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "College"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "PremiumPackage" ADD CONSTRAINT "PremiumPackage_subjectOfferingId_fkey" FOREIGN KEY ("subjectOfferingId") REFERENCES "SubjectOffering"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "PaymentOrder" ADD CONSTRAINT "PaymentOrder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PaymentOrder" ADD CONSTRAINT "PaymentOrder_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "College"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PaymentOrder" ADD CONSTRAINT "PaymentOrder_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "PremiumPackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Payment" ADD CONSTRAINT "Payment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "PaymentOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Payment" ADD CONSTRAINT "Payment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Payment" ADD CONSTRAINT "Payment_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "College"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PremiumEntitlement" ADD CONSTRAINT "PremiumEntitlement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PremiumEntitlement" ADD CONSTRAINT "PremiumEntitlement_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "College"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PremiumEntitlement" ADD CONSTRAINT "PremiumEntitlement_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "PremiumPackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PremiumEntitlement" ADD CONSTRAINT "PremiumEntitlement_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Refund" ADD CONSTRAINT "Refund_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "PaymentOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Refund" ADD CONSTRAINT "Refund_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TimetableEntry" ADD CONSTRAINT "TimetableEntry_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "College"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TimetableEntry" ADD CONSTRAINT "TimetableEntry_collegeBranchId_fkey" FOREIGN KEY ("collegeBranchId") REFERENCES "CollegeBranch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TimetableEntry" ADD CONSTRAINT "TimetableEntry_semesterId_fkey" FOREIGN KEY ("semesterId") REFERENCES "Semester"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "TimetableEntry" ADD CONSTRAINT "TimetableEntry_divisionId_fkey" FOREIGN KEY ("divisionId") REFERENCES "Division"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "TimetableEntry" ADD CONSTRAINT "TimetableEntry_subjectOfferingId_fkey" FOREIGN KEY ("subjectOfferingId") REFERENCES "SubjectOffering"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "TimetableEntry" ADD CONSTRAINT "TimetableEntry_facultyUserId_fkey" FOREIGN KEY ("facultyUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "TimetableReminder" ADD CONSTRAINT "TimetableReminder_timetableId_fkey" FOREIGN KEY ("timetableId") REFERENCES "TimetableEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TimetableReminder" ADD CONSTRAINT "TimetableReminder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Material" ADD COLUMN "isPremium" BOOLEAN NOT NULL DEFAULT false;

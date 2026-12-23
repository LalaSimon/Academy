-- CreateEnum
CREATE TYPE "ClassBilling" AS ENUM ('MONTHLY', 'SINGLE');

-- AlterTable
ALTER TABLE "Class" ADD COLUMN "billing" "ClassBilling";

-- AlterTable
ALTER TABLE "GroupStudent" ADD COLUMN "billFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "PaymentItem" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "classDate" TIMESTAMP(3),
    "amount" DECIMAL(10,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "studentId" TEXT NOT NULL,
    "paymentId" TEXT,

    CONSTRAINT "PaymentItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PaymentItem_studentId_idx" ON "PaymentItem"("studentId");

-- CreateIndex
CREATE INDEX "PaymentItem_paymentId_idx" ON "PaymentItem"("paymentId");

-- CreateIndex
CREATE INDEX "PaymentItem_sourceId_idx" ON "PaymentItem"("sourceId");

-- AddForeignKey
ALTER TABLE "PaymentItem" ADD CONSTRAINT "PaymentItem_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentItem" ADD CONSTRAINT "PaymentItem_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Existing members: charged since they joined
UPDATE "GroupStudent" SET "billFrom" = "joinedAt";

-- New rules start next month. The old cron already charged the current one,
-- and single classes were charged when created, so both stay NULL.
UPDATE "Class" SET "billing" = 'MONTHLY'
WHERE "scheduleId" IS NOT NULL
  AND "scheduledAt" >= ((date_trunc('month', now() AT TIME ZONE 'Europe/Warsaw') + interval '1 month') AT TIME ZONE 'Europe/Warsaw') AT TIME ZONE 'UTC';

-- CreateEnum
CREATE TYPE "ClubCutType" AS ENUM ('PERCENTAGE', 'FLAT');

-- CreateEnum
CREATE TYPE "BookingApprovalMode" AS ENUM ('AUTO', 'MANUAL');

-- CreateEnum
CREATE TYPE "UserFeeType" AS ENUM ('PERCENTAGE', 'FLAT');

-- CreateEnum
CREATE TYPE "BookingApprovalStatus" AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'NOT_REQUIRED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'BOOKING_APPROVAL_REQUESTED';
ALTER TYPE "NotificationType" ADD VALUE 'BOOKING_APPROVED';
ALTER TYPE "NotificationType" ADD VALUE 'BOOKING_INPERSON_FEE_NOTICE';
ALTER TYPE "NotificationType" ADD VALUE 'AR_PAYMENT_RECEIVED';

-- AlterEnum
BEGIN;
CREATE TYPE "SubscriptionTier_new" AS ENUM ('PRO');
ALTER TABLE "subscriptions" ALTER COLUMN "tier" TYPE "SubscriptionTier_new" USING ("tier"::text::"SubscriptionTier_new");
ALTER TYPE "SubscriptionTier" RENAME TO "SubscriptionTier_old";
ALTER TYPE "SubscriptionTier_new" RENAME TO "SubscriptionTier";
DROP TYPE "public"."SubscriptionTier_old";
COMMIT;

-- AlterTable
ALTER TABLE "bookings" DROP COLUMN "platform_cut_percent",
ADD COLUMN     "amount_paid_online" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "approval_status" "BookingApprovalStatus" NOT NULL DEFAULT 'NOT_REQUIRED',
ADD COLUMN     "ar_entry_id" UUID,
ADD COLUMN     "club_cut_afn" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "club_cut_type" "ClubCutType" NOT NULL DEFAULT 'PERCENTAGE',
ADD COLUMN     "club_cut_value" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "deposit_percent" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN     "is_deposit_payment" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "user_fee_afn" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "user_fee_type" "UserFeeType" NOT NULL DEFAULT 'FLAT',
ADD COLUMN     "user_fee_value" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "clubs" ADD COLUMN     "booking_approval_mode" "BookingApprovalMode" NOT NULL DEFAULT 'AUTO',
ADD COLUMN     "cut_active" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "cut_type" "ClubCutType" NOT NULL DEFAULT 'PERCENTAGE',
ADD COLUMN     "cut_value" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "slots" ADD COLUMN     "deposit_percent" DECIMAL(5,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "subscriptions" DROP COLUMN "auto_renew",
ALTER COLUMN "tier" SET DEFAULT 'PRO';

-- CreateTable
CREATE TABLE "club_ar_entries" (
    "id" UUID NOT NULL,
    "club_id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "club_cut_afn" DECIMAL(10,2) NOT NULL,
    "user_fee_afn" DECIMAL(10,2) NOT NULL,
    "total_owed_afn" DECIMAL(10,2) NOT NULL,
    "paid_afn" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "remaining_afn" DECIMAL(10,2) NOT NULL,
    "settled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "club_ar_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "club_ar_payments" (
    "id" UUID NOT NULL,
    "club_id" UUID NOT NULL,
    "amount_afn" DECIMAL(10,2) NOT NULL,
    "recorded_by_id" UUID NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "club_ar_payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "club_ar_entries_booking_id_key" ON "club_ar_entries"("booking_id");

-- CreateIndex
CREATE INDEX "club_ar_entries_club_id_idx" ON "club_ar_entries"("club_id");

-- CreateIndex
CREATE INDEX "club_ar_entries_settled_at_idx" ON "club_ar_entries"("settled_at");

-- CreateIndex
CREATE INDEX "club_ar_payments_club_id_idx" ON "club_ar_payments"("club_id");

-- CreateIndex
CREATE UNIQUE INDEX "bookings_ar_entry_id_key" ON "bookings"("ar_entry_id");

-- AddForeignKey
ALTER TABLE "club_ar_entries" ADD CONSTRAINT "club_ar_entries_club_id_fkey" FOREIGN KEY ("club_id") REFERENCES "clubs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "club_ar_entries" ADD CONSTRAINT "club_ar_entries_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "club_ar_payments" ADD CONSTRAINT "club_ar_payments_club_id_fkey" FOREIGN KEY ("club_id") REFERENCES "clubs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "club_ar_payments" ADD CONSTRAINT "club_ar_payments_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

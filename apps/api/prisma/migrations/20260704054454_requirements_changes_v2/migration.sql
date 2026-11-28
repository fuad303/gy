/*
  Warnings:

  - You are about to drop the column `date` on the `slots` table. All the data in the column will be lost.
  - You are about to drop the column `start_hour` on the `slots` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[club_id,start_utc]` on the table `slots` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `city_id` to the `clubs` table without a default value. This is not possible if the table is not empty.
  - Added the required column `end_utc` to the `slots` table without a default value. This is not possible if the table is not empty.
  - Added the required column `start_utc` to the `slots` table without a default value. This is not possible if the table is not empty.
  - Added the required column `city_id` to the `teams` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "ClubRegistrationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "SubscriptionTier" AS ENUM ('PRO', 'PLUS');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'CANCELLED');

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'CLUB_REGISTRATION_REQUESTED';

-- DropIndex
DROP INDEX "slots_club_id_date_idx";

-- DropIndex
DROP INDEX "slots_club_id_date_start_hour_key";

-- DropIndex
DROP INDEX "slots_status_date_idx";

-- AlterTable
ALTER TABLE "clubs" ADD COLUMN     "city_id" UUID NOT NULL;

-- AlterTable
ALTER TABLE "slots" DROP COLUMN "date",
DROP COLUMN "start_hour",
ADD COLUMN     "end_utc" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "start_utc" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "teams" ADD COLUMN     "city_id" UUID NOT NULL;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "city_id" UUID;

-- CreateTable
CREATE TABLE "cities" (
    "id" UUID NOT NULL,
    "name_fa" TEXT NOT NULL,
    "name_ps" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "club_registration_requests" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "club_number" INTEGER NOT NULL,
    "status" "ClubRegistrationStatus" NOT NULL DEFAULT 'PENDING',
    "fee_paid" BOOLEAN NOT NULL DEFAULT false,
    "fee_amount_afn" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "city_id" UUID NOT NULL,
    "google_maps_link" TEXT,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "rejection_reason" TEXT,
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "club_registration_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscriptions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "tier" "SubscriptionTier" NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "started_at" TIMESTAMP(3) NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "auto_renew" BOOLEAN NOT NULL DEFAULT true,
    "amount_paid_afn" DECIMAL(10,2) NOT NULL,
    "gateway_name" TEXT,
    "transaction_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cities_name_fa_name_ps_key" ON "cities"("name_fa", "name_ps");

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_transaction_id_key" ON "subscriptions"("transaction_id");

-- CreateIndex
CREATE INDEX "subscriptions_user_id_status_idx" ON "subscriptions"("user_id", "status");

-- CreateIndex
CREATE INDEX "subscriptions_expires_at_idx" ON "subscriptions"("expires_at");

-- CreateIndex
CREATE INDEX "slots_club_id_start_utc_idx" ON "slots"("club_id", "start_utc");

-- CreateIndex
CREATE INDEX "slots_status_start_utc_idx" ON "slots"("status", "start_utc");

-- CreateIndex
CREATE UNIQUE INDEX "slots_club_id_start_utc_key" ON "slots"("club_id", "start_utc");

-- AddForeignKey
ALTER TABLE "clubs" ADD CONSTRAINT "clubs_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "club_registration_requests" ADD CONSTRAINT "club_registration_requests_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "club_registration_requests" ADD CONSTRAINT "club_registration_requests_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "club_registration_requests" ADD CONSTRAINT "club_registration_requests_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

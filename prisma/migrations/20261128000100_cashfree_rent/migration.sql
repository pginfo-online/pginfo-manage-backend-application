-- CreateEnum
CREATE TYPE "rent_commission_type" AS ENUM ('PERCENTAGE', 'FIXED', 'EXEMPT');

-- CreateEnum
CREATE TYPE "rent_settlement_status" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'REVERSED');

-- AlterEnum
ALTER TYPE "payment_status" ADD VALUE 'EXPIRED';

-- AlterEnum
ALTER TYPE "payment_mode" ADD VALUE 'CASHFREE';

-- AlterTable
ALTER TABLE "payments" ADD COLUMN     "cashfree_charge_date" DATE,
ADD COLUMN     "cashfree_charge_sent_at" TIMESTAMPTZ,
ADD COLUMN     "cashfree_confirmation_at" TIMESTAMPTZ,
ADD COLUMN     "cashfree_mandate_id" UUID,
ADD COLUMN     "cashfree_order_id" TEXT,
ADD COLUMN     "cashfree_payment_id" TEXT;

-- AlterTable
ALTER TABLE "landlord_payout_accounts" ADD COLUMN     "cashfree_vendor_id" TEXT,
ADD COLUMN     "cashfree_vendor_status" TEXT;

-- AlterTable
ALTER TABLE "tenant_mandates" ADD COLUMN     "cashfree_ends_at" DATE,
ADD COLUMN     "cashfree_invite_hash" TEXT,
ADD COLUMN     "cashfree_owner_basis_points" INTEGER,
ADD COLUMN     "cashfree_subscription_id" TEXT,
ALTER COLUMN "razorpay_subscription_id" DROP NOT NULL;

-- CreateTable
CREATE TABLE "rent_commissions" (
    "scope" TEXT NOT NULL,
    "type" "rent_commission_type" NOT NULL,
    "value" INTEGER NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "rent_commissions_pkey" PRIMARY KEY ("scope")
);

-- CreateTable
CREATE TABLE "cashfree_rent_splits" (
    "payment_id" UUID NOT NULL,
    "payout_account_id" UUID NOT NULL,
    "vendor_id" TEXT NOT NULL,
    "commission_type" "rent_commission_type" NOT NULL,
    "commission_value" INTEGER NOT NULL,
    "commission_amount" INTEGER NOT NULL,
    "owner_amount" INTEGER NOT NULL,
    "status" "rent_settlement_status" NOT NULL DEFAULT 'PENDING',
    "settlement_id" TEXT,
    "settled_amount" INTEGER,
    "reconciled_at" TIMESTAMPTZ,

    CONSTRAINT "cashfree_rent_splits_pkey" PRIMARY KEY ("payment_id")
);

-- CreateTable
CREATE TABLE "cashfree_vendor_settlements" (
    "vendor_id" TEXT NOT NULL,
    "settlement_id" TEXT NOT NULL,
    "status" "rent_settlement_status" NOT NULL,
    "amount" INTEGER NOT NULL,
    "bank_reference" TEXT,
    "event_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "cashfree_vendor_settlements_pkey" PRIMARY KEY ("vendor_id","settlement_id")
);

-- CreateTable
CREATE TABLE "cashfree_rent_refunds" (
    "id" UUID NOT NULL,
    "payment_id" UUID NOT NULL,
    "provider_id" TEXT,
    "amount" INTEGER NOT NULL,
    "owner_amount" INTEGER,
    "status" TEXT NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cashfree_rent_refunds_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cashfree_rent_splits_vendor_id_settlement_id_idx" ON "cashfree_rent_splits"("vendor_id", "settlement_id");

-- CreateIndex
CREATE INDEX "cashfree_rent_splits_reconciled_at_idx" ON "cashfree_rent_splits"("reconciled_at");

-- CreateIndex
CREATE UNIQUE INDEX "cashfree_rent_refunds_provider_id_key" ON "cashfree_rent_refunds"("provider_id");

-- CreateIndex
CREATE INDEX "cashfree_rent_refunds_payment_id_idx" ON "cashfree_rent_refunds"("payment_id");

-- CreateIndex
CREATE UNIQUE INDEX "payments_cashfree_order_id_key" ON "payments"("cashfree_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "payments_cashfree_payment_id_key" ON "payments"("cashfree_payment_id");

-- CreateIndex
CREATE UNIQUE INDEX "payments_cashfree_mandate_id_cashfree_charge_date_key" ON "payments"("cashfree_mandate_id", "cashfree_charge_date");

-- CreateIndex
CREATE UNIQUE INDEX "landlord_payout_accounts_cashfree_vendor_id_key" ON "landlord_payout_accounts"("cashfree_vendor_id");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_mandates_cashfree_subscription_id_key" ON "tenant_mandates"("cashfree_subscription_id");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_mandates_cashfree_invite_hash_key" ON "tenant_mandates"("cashfree_invite_hash");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_cashfree_mandate_id_fkey" FOREIGN KEY ("cashfree_mandate_id") REFERENCES "tenant_mandates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cashfree_rent_splits" ADD CONSTRAINT "cashfree_rent_splits_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cashfree_rent_splits" ADD CONSTRAINT "cashfree_rent_splits_payout_account_id_fkey" FOREIGN KEY ("payout_account_id") REFERENCES "landlord_payout_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cashfree_rent_refunds" ADD CONSTRAINT "cashfree_rent_refunds_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Financial invariants apply to persisted rules and split/refund components.
ALTER TABLE "rent_commissions" ADD CONSTRAINT "rent_commissions_value_check" CHECK (
    ("type" = 'PERCENTAGE' AND "value" BETWEEN 0 AND 9999)
    OR ("type" = 'FIXED' AND "value" >= 0)
    OR ("type" = 'EXEMPT' AND "value" = 0)
);
ALTER TABLE "cashfree_rent_splits" ADD CONSTRAINT "cashfree_rent_splits_amount_check"
    CHECK ("commission_amount" >= 0 AND "owner_amount" > 0 AND ("settled_amount" IS NULL OR "settled_amount" >= 0));
ALTER TABLE "cashfree_rent_refunds" ADD CONSTRAINT "cashfree_rent_refunds_amount_check"
    CHECK ("amount" > 0 AND ("owner_amount" IS NULL OR "owner_amount" BETWEEN 0 AND "amount"));

-- Additive, non-destructive migration for the redesigned Property Module:
-- 1. Rich property metadata (images, coverImage, gender, rules, foodSettings, listingConfig, listingSlug, isListedPublicly)
-- 2. Indexed nullable property_id on audit_logs for fast property timeline queries
-- 3. room_cleaning_logs table for the interactive Cleaning Checklist

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'room_cleaning_status') THEN
    CREATE TYPE "room_cleaning_status" AS ENUM ('CLEAN', 'NEEDS_CLEANING', 'IN_PROGRESS');
  END IF;
END $$;

ALTER TABLE "properties"
  ADD COLUMN IF NOT EXISTS "images" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "cover_image" TEXT,
  ADD COLUMN IF NOT EXISTS "gender" TEXT NOT NULL DEFAULT 'CO_ED',
  ADD COLUMN IF NOT EXISTS "rules" JSONB,
  ADD COLUMN IF NOT EXISTS "food_settings" JSONB,
  ADD COLUMN IF NOT EXISTS "listing_config" JSONB,
  ADD COLUMN IF NOT EXISTS "listing_slug" TEXT,
  ADD COLUMN IF NOT EXISTS "is_listed_publicly" BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS "properties_listing_slug_key" ON "properties"("listing_slug") WHERE "listing_slug" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "properties_is_listed_publicly_idx" ON "properties"("is_listed_publicly");

ALTER TABLE "audit_logs"
  ADD COLUMN IF NOT EXISTS "property_id" UUID;

CREATE INDEX IF NOT EXISTS "audit_logs_org_property_created_idx" ON "audit_logs"("organization_id", "property_id", "created_at");

CREATE TABLE IF NOT EXISTS "room_cleaning_logs" (
  "id" UUID NOT NULL,
  "organization_id" UUID NOT NULL,
  "property_id" UUID NOT NULL,
  "room_id" UUID NOT NULL,
  "status" "room_cleaning_status" NOT NULL DEFAULT 'NEEDS_CLEANING',
  "cleaned_by" TEXT,
  "notes" TEXT,
  "tasks" JSONB,
  "last_cleaned_at" TIMESTAMPTZ,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "room_cleaning_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "room_cleaning_logs_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "room_cleaning_logs_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "room_cleaning_logs_room_id_key" ON "room_cleaning_logs"("room_id");
CREATE INDEX IF NOT EXISTS "room_cleaning_logs_organization_id_property_id_status_idx" ON "room_cleaning_logs"("organization_id", "property_id", "status");

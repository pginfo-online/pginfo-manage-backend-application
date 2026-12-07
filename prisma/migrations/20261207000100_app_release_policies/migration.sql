-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "AppUpdateType" AS ENUM ('OFF', 'REMIND_LATER', 'OPTIONAL', 'MANDATORY', 'UNDER_MAINTENANCE');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "app_release_policies" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "platform" TEXT NOT NULL,
    "update_type" "AppUpdateType" NOT NULL DEFAULT 'OFF',
    "latest_version" TEXT NOT NULL DEFAULT '1.0.0',
    "min_supported_version" TEXT NOT NULL DEFAULT '1.0.0',
    "latest_build" INTEGER NOT NULL DEFAULT 1,
    "min_supported_build" INTEGER NOT NULL DEFAULT 1,
    "title" TEXT NOT NULL DEFAULT 'Update Available',
    "message" TEXT NOT NULL DEFAULT 'A new version of PgInfo is available.',
    "release_notes" JSONB NOT NULL DEFAULT '[]',
    "store_url" TEXT NOT NULL DEFAULT '',
    "remind_interval_hours" INTEGER NOT NULL DEFAULT 24,
    "maintenance_eta" TIMESTAMPTZ,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "updated_by_user_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_release_policies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "app_release_policies_platform_key" ON "app_release_policies"("platform");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "app_release_policies" ADD CONSTRAINT "app_release_policies_updated_by_user_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "app_versions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "platform" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "build" INTEGER NOT NULL,
    "min_supported_version" TEXT NOT NULL DEFAULT '1.0.0',
    "min_supported_build" INTEGER NOT NULL DEFAULT 1,
    "update_type" "AppUpdateType" NOT NULL DEFAULT 'OPTIONAL',
    "rollout_percentage" INTEGER NOT NULL DEFAULT 100,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_maintenance" BOOLEAN NOT NULL DEFAULT false,
    "title" TEXT NOT NULL DEFAULT 'Update Available',
    "message" TEXT NOT NULL DEFAULT 'A new version of PgInfo is available.',
    "release_notes" JSONB NOT NULL DEFAULT '[]',
    "store_url" TEXT NOT NULL DEFAULT '',
    "remind_interval_hours" INTEGER NOT NULL DEFAULT 24,
    "maintenance_eta" TIMESTAMPTZ,
    "created_by_user_id" UUID,
    "updated_by_user_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "app_versions_platform_version_build_key" ON "app_versions"("platform", "version", "build");
CREATE INDEX IF NOT EXISTS "app_versions_platform_is_active_build_idx" ON "app_versions"("platform", "is_active", "build" DESC);

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "app_versions" ADD CONSTRAINT "app_versions_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "app_versions" ADD CONSTRAINT "app_versions_updated_by_user_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

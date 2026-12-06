CREATE TABLE "listing_identity_links" (
  "user_id" UUID PRIMARY KEY REFERENCES "users"("id") ON DELETE RESTRICT,
  "mongo_user_id" VARCHAR(24) NOT NULL UNIQUE CHECK ("mongo_user_id" ~ '^[0-9a-f]{24}$'),
  "linked_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

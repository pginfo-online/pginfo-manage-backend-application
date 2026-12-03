CREATE TABLE "property_meal_schedules" (
  "property_id" UUID PRIMARY KEY REFERENCES "properties" ("id") ON DELETE CASCADE,
  "days" JSONB NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1 CHECK ("version" > 0),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

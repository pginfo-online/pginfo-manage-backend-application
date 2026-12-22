ALTER TABLE "rooms" ADD COLUMN "type_tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
CREATE INDEX "rooms_type_tags_idx" ON "rooms" USING GIN ("type_tags");

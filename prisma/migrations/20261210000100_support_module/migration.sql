-- CreateEnum
CREATE TYPE "support_ticket_status" AS ENUM ('OPEN', 'IN_PROGRESS', 'WAITING_FOR_CUSTOMER', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "support_priority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "support_demo_status" AS ENUM ('REQUESTED', 'CONFIRMED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "support_resource_kind" AS ENUM ('FAQ', 'TUTORIAL');

-- CreateTable
CREATE TABLE "support_tickets" (
    "id" UUID NOT NULL,
    "number" SERIAL NOT NULL,
    "requester_id" UUID NOT NULL,
    "assignee_id" UUID,
    "description" VARCHAR(4000) NOT NULL,
    "reported_urgent" BOOLEAN NOT NULL DEFAULT false,
    "status" "support_ticket_status" NOT NULL DEFAULT 'OPEN',
    "priority" "support_priority" NOT NULL DEFAULT 'NORMAL',
    "resolution" VARCHAR(2000),
    "request_key" UUID NOT NULL,
    "request_hash" CHAR(64) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "resolved_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_attachments" (
    "id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "storage_id" TEXT NOT NULL,
    "filename" VARCHAR(120) NOT NULL,
    "content_type" VARCHAR(32) NOT NULL,
    "format" VARCHAR(12) NOT NULL,
    "bytes" INTEGER NOT NULL,

    CONSTRAINT "support_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_ticket_events" (
    "id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "support_ticket_status" NOT NULL,
    "changes" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_ticket_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_demos" (
    "id" UUID NOT NULL,
    "requester_id" UUID NOT NULL,
    "full_name" VARCHAR(120) NOT NULL,
    "contact" VARCHAR(16) NOT NULL,
    "capacity" INTEGER NOT NULL,
    "scheduled_at" TIMESTAMPTZ NOT NULL,
    "status" "support_demo_status" NOT NULL DEFAULT 'REQUESTED',
    "message" VARCHAR(1000),
    "request_key" UUID NOT NULL,
    "request_hash" CHAR(64) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "support_demos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_resources" (
    "id" UUID NOT NULL,
    "kind" "support_resource_kind" NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "body" VARCHAR(4000),
    "video_url" VARCHAR(2048),
    "thumbnail_url" VARCHAR(2048),
    "storage_id" TEXT,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "support_resources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_notifications" (
    "id" UUID NOT NULL,
    "recipient_id" UUID NOT NULL,
    "ticket_id" UUID,
    "demo_id" UUID,
    "title" VARCHAR(160) NOT NULL,
    "message" VARCHAR(2000) NOT NULL,
    "read_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "support_tickets_number_key" ON "support_tickets"("number");

-- CreateIndex
CREATE INDEX "support_tickets_requester_id_created_at_id_idx" ON "support_tickets"("requester_id", "created_at" DESC, "id");

-- CreateIndex
CREATE INDEX "support_tickets_requester_id_status_created_at_id_idx" ON "support_tickets"("requester_id", "status", "created_at" DESC, "id");

-- CreateIndex
CREATE INDEX "support_tickets_status_created_at_id_idx" ON "support_tickets"("status", "created_at" DESC, "id");

-- CreateIndex
CREATE INDEX "support_tickets_priority_status_idx" ON "support_tickets"("priority", "status");

-- CreateIndex
CREATE INDEX "support_tickets_assignee_id_status_idx" ON "support_tickets"("assignee_id", "status");

-- CreateIndex
CREATE INDEX "support_tickets_created_at_id_idx" ON "support_tickets"("created_at" DESC, "id");

-- CreateIndex
CREATE INDEX "support_tickets_resolved_at_idx" ON "support_tickets"("resolved_at");

-- CreateIndex
CREATE UNIQUE INDEX "support_tickets_requester_id_request_key_key" ON "support_tickets"("requester_id", "request_key");

-- CreateIndex
CREATE UNIQUE INDEX "support_attachments_storage_id_key" ON "support_attachments"("storage_id");

-- CreateIndex
CREATE INDEX "support_attachments_ticket_id_idx" ON "support_attachments"("ticket_id");

-- CreateIndex
CREATE UNIQUE INDEX "support_ticket_events_ticket_id_version_key" ON "support_ticket_events"("ticket_id", "version");

-- CreateIndex
CREATE INDEX "support_demos_status_scheduled_at_id_idx" ON "support_demos"("status", "scheduled_at", "id");

-- CreateIndex
CREATE INDEX "support_demos_scheduled_at_id_idx" ON "support_demos"("scheduled_at", "id");

-- CreateIndex
CREATE UNIQUE INDEX "support_demos_requester_id_request_key_key" ON "support_demos"("requester_id", "request_key");

-- CreateIndex
CREATE UNIQUE INDEX "support_resources_storage_id_key" ON "support_resources"("storage_id");

-- CreateIndex
CREATE INDEX "support_resources_kind_published_sort_order_id_idx" ON "support_resources"("kind", "published", "sort_order", "id");

-- CreateIndex
CREATE INDEX "support_resources_kind_sort_order_id_idx" ON "support_resources"("kind", "sort_order", "id");

-- CreateIndex
CREATE INDEX "support_notifications_recipient_id_created_at_id_idx" ON "support_notifications"("recipient_id", "created_at" DESC, "id");

-- CreateIndex
CREATE INDEX "support_notifications_recipient_id_read_at_idx" ON "support_notifications"("recipient_id", "read_at");

-- CreateIndex
CREATE INDEX "support_notifications_ticket_id_idx" ON "support_notifications"("ticket_id");

-- CreateIndex
CREATE INDEX "support_notifications_demo_id_idx" ON "support_notifications"("demo_id");

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_requester_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_attachments" ADD CONSTRAINT "support_attachments_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_ticket_events" ADD CONSTRAINT "support_ticket_events_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_ticket_events" ADD CONSTRAINT "support_ticket_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_demos" ADD CONSTRAINT "support_demos_requester_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_notifications" ADD CONSTRAINT "support_notifications_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_notifications" ADD CONSTRAINT "support_notifications_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_notifications" ADD CONSTRAINT "support_notifications_demo_id_fkey" FOREIGN KEY ("demo_id") REFERENCES "support_demos"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "support_tickets"
  ADD CONSTRAINT "support_tickets_resolution_state_check"
  CHECK (
    ("status" IN ('RESOLVED', 'CLOSED') AND "resolution" IS NOT NULL AND "resolved_at" IS NOT NULL)
    OR ("status" NOT IN ('RESOLVED', 'CLOSED') AND "resolution" IS NULL AND "resolved_at" IS NULL)
  );

ALTER TABLE "support_demos"
  ADD CONSTRAINT "support_demos_capacity_check" CHECK ("capacity" BETWEEN 1 AND 100000);

ALTER TABLE "support_resources"
  ADD CONSTRAINT "support_resources_kind_check" CHECK (
    ("kind" = 'FAQ' AND "body" IS NOT NULL AND "video_url" IS NULL AND "storage_id" IS NULL AND "thumbnail_url" IS NULL)
    OR ("kind" = 'TUTORIAL' AND "video_url" IS NOT NULL)
  );

ALTER TABLE "support_notifications"
  ADD CONSTRAINT "support_notifications_subject_check" CHECK (num_nonnulls("ticket_id", "demo_id") = 1);

INSERT INTO "support_resources" ("id", "kind", "title", "body", "published", "sort_order", "updated_at")
VALUES
  ('203ecde0-771c-4ac1-a384-9b94d9250d82', 'FAQ', 'How do I report an issue?',
   'Tap Report an Issue, describe what happened, and add screenshots if they help explain the problem. You can mark the ticket urgent before submitting it.', true, 10, CURRENT_TIMESTAMP),
  ('203ecde0-771c-4ac1-a384-9b94d9250d83', 'FAQ', 'Where can I check my ticket status?',
   'Open Support and look under In Progress or Resolved. Select a ticket to view its details and status history.', true, 20, CURRENT_TIMESTAMP),
  ('203ecde0-771c-4ac1-a384-9b94d9250d84', 'FAQ', 'How do I book a free demo?',
   'Tap Reserve Now in Support, enter your contact details and choose a preferred time in IST. Check Support updates for a confirmation.', true, 30, CURRENT_TIMESTAMP);

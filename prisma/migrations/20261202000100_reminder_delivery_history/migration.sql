CREATE INDEX CONCURRENTLY IF NOT EXISTS "audit_logs_whatsapp_reminders_recipient_idx"
ON "audit_logs" USING GIN (("metadata"->'whatsappDeliveries') jsonb_path_ops)
WHERE "action" IN ('communications.autopay_reminders_sent', 'communications.rent_reminders_sent');

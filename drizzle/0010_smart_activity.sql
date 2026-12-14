CREATE TABLE IF NOT EXISTS "activity_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "creator_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "actor_id" text REFERENCES "users"("id") ON DELETE SET NULL,
  "actor_type" text NOT NULL DEFAULT 'user',
  "module" text NOT NULL,
  "event_type" text NOT NULL,
  "entity_type" text NOT NULL,
  "entity_id" text NOT NULL,
  "title" text NOT NULL,
  "description" text,
  "href" text NOT NULL,
  "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "attention" boolean NOT NULL DEFAULT false,
  "grouping_key" text,
  "idempotency_key" text NOT NULL UNIQUE,
  "schema_version" integer NOT NULL DEFAULT 1,
  "created_at" timestamp NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "activity_events_creator_created_idx" ON "activity_events" ("creator_id", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "activity_events_creator_module_idx" ON "activity_events" ("creator_id", "module", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "activity_events_entity_idx" ON "activity_events" ("entity_type", "entity_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "activity_user_state" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "event_id" uuid NOT NULL REFERENCES "activity_events"("id") ON DELETE CASCADE,
  "read_at" timestamp,
  "pinned_at" timestamp,
  "dismissed_at" timestamp,
  "snoozed_until" timestamp,
  "reminder_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now(),
  CONSTRAINT "activity_user_state_user_event_unique" UNIQUE ("user_id", "event_id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "activity_user_state_user_idx" ON "activity_user_state" ("user_id", "updated_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "activity_reminders" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "event_id" uuid REFERENCES "activity_events"("id") ON DELETE SET NULL,
  "entity_type" text,
  "entity_id" text,
  "scheduled_at" timestamp NOT NULL,
  "time_zone" text NOT NULL,
  "status" text NOT NULL DEFAULT 'scheduled',
  "cancelled_at" timestamp,
  "delivered_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "activity_reminders_user_due_idx" ON "activity_reminders" ("user_id", "status", "scheduled_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "recent_access" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "entity_type" text NOT NULL,
  "entity_id" text NOT NULL,
  "last_accessed_at" timestamp NOT NULL DEFAULT now(),
  CONSTRAINT "recent_access_user_entity_unique" UNIQUE ("user_id", "entity_type", "entity_id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "recent_access_user_accessed_idx" ON "recent_access" ("user_id", "last_accessed_at");
--> statement-breakpoint
INSERT INTO "activity_events" ("creator_id", "actor_id", "actor_type", "module", "event_type", "entity_type", "entity_id", "title", "description", "href", "idempotency_key", "created_at")
SELECT c.creator_id, c.creator_id, 'user', 'clients', 'created', 'client', c.id, 'New client', c.name, '/admin/clients?search=' || replace(c.name, ' ', '%20'), c.creator_id || ':clients:created:' || c.id, c.created_at
FROM "clients" c ON CONFLICT ("idempotency_key") DO NOTHING;
--> statement-breakpoint
INSERT INTO "activity_events" ("creator_id", "actor_id", "actor_type", "module", "event_type", "entity_type", "entity_id", "title", "description", "href", "idempotency_key", "created_at")
SELECT p.creator_id, p.creator_id, 'user', 'projects', 'created', 'project', p.id::text, 'Project created', p.name, '/admin/projects/' || p.id, p.creator_id || ':projects:created:' || p.id, p.created_at
FROM "projects" p ON CONFLICT ("idempotency_key") DO NOTHING;
--> statement-breakpoint
INSERT INTO "activity_events" ("creator_id", "actor_id", "actor_type", "module", "event_type", "entity_type", "entity_id", "title", "description", "href", "idempotency_key", "created_at")
SELECT g.creator_id, g.creator_id, 'user', 'galleries', 'created', 'gallery', g.id::text, 'Gallery created', g.title, '/admin/galleries/' || g.id, g.creator_id || ':galleries:created:' || g.id, g.created_at
FROM "galleries" g ON CONFLICT ("idempotency_key") DO NOTHING;
--> statement-breakpoint
INSERT INTO "activity_events" ("creator_id", "actor_id", "actor_type", "module", "event_type", "entity_type", "entity_id", "title", "description", "href", "idempotency_key", "created_at")
SELECT q.creator_id, q.creator_id, 'user', 'quotes', 'created', 'quote', q.id::text, 'Quotation created', q.title, '/admin/quotes?search=' || replace(q.title, ' ', '%20'), q.creator_id || ':quotes:created:' || q.id, q.created_at
FROM "quotes" q ON CONFLICT ("idempotency_key") DO NOTHING;
--> statement-breakpoint
INSERT INTO "activity_events" ("creator_id", "actor_id", "actor_type", "module", "event_type", "entity_type", "entity_id", "title", "description", "href", "idempotency_key", "created_at")
SELECT i.creator_id, i.creator_id, 'user', 'invoices', 'created', 'invoice', i.id::text, 'Invoice created · ' || i.invoice_number, i.title, '/admin/invoices?search=' || replace(i.invoice_number, ' ', '%20'), i.creator_id || ':invoices:created:' || i.id, i.created_at
FROM "invoices" i ON CONFLICT ("idempotency_key") DO NOTHING;
--> statement-breakpoint
INSERT INTO "activity_events" ("creator_id", "actor_id", "actor_type", "module", "event_type", "entity_type", "entity_id", "title", "description", "href", "idempotency_key", "created_at")
SELECT c.creator_id, c.creator_id, 'user', 'contracts', 'created', 'contract', c.id::text, 'Contract created', c.title, '/admin/contracts/' || c.id, c.creator_id || ':contracts:created:' || c.id, c.created_at
FROM "contracts" c ON CONFLICT ("idempotency_key") DO NOTHING;

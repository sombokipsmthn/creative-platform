ALTER TABLE "activity_reminders" ADD COLUMN IF NOT EXISTS "updated_at" timestamp NOT NULL DEFAULT now();

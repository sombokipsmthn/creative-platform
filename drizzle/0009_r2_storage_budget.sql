CREATE TABLE "r2_stored_objects" (
	"key" text PRIMARY KEY NOT NULL,
	"bytes" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "r2_usage_counters" (
	"key" text PRIMARY KEY NOT NULL,
	"used" bigint NOT NULL
);

import { eq, lte, sql } from "drizzle-orm";
import type { db } from "@/db";
import { r2StoredObjects, r2UsageCounters } from "@/db/schema";

const STORAGE_BYTES = 8_000_000_000;
// A billing period can overlap parts of multiple UTC days. Daily limits
// leave space for those partial days and for bucket administration.
const DAILY_LIMIT = { put: 20_000, get: 200_000 };

export class R2BudgetError extends Error {
  constructor(resource: string) {
    super(`R2 ${resource} limit reached.`);
  }
}

async function reserve(
  database: Pick<typeof db, "insert">,
  key: string,
  amount: number,
  limit: number,
  resource: string,
) {
  if (amount > limit) throw new R2BudgetError(resource);
  const rows = await database.insert(r2UsageCounters).values({ key, used: amount })
    .onConflictDoUpdate({
      target: r2UsageCounters.key,
      set: { used: sql`${r2UsageCounters.used} + ${amount}` },
      setWhere: lte(r2UsageCounters.used, limit - amount),
    }).returning({ key: r2UsageCounters.key });
  if (!rows.length) throw new R2BudgetError(resource);
}

export async function reserveR2Operation(bucket: string, method: "put" | "get") {
  const { db } = await import("@/db");
  const day = new Date().toISOString().slice(0, 10);
  await reserve(db, `${bucket}:${day}:${method}`, 1, DAILY_LIMIT[method], `daily ${method === "put" ? "upload" : "read"}`);
}

export async function reserveR2Storage(bucket: string, key: string, bytes: number) {
  const { db } = await import("@/db");
  await db.transaction(async (tx) => {
    await reserve(tx, `${bucket}:bytes`, bytes, STORAGE_BYTES, "storage");
    await tx.insert(r2StoredObjects).values({ key: `${bucket}:${key}`, bytes });
  });
}

export async function releaseR2Storage(bucket: string, key: string) {
  const { db } = await import("@/db");
  await db.transaction(async (tx) => {
    const [object] = await tx.delete(r2StoredObjects)
      .where(eq(r2StoredObjects.key, `${bucket}:${key}`)).returning({ bytes: r2StoredObjects.bytes });
    if (!object) return;
    await tx.update(r2UsageCounters).set({ used: sql`${r2UsageCounters.used} - ${object.bytes}` })
      .where(eq(r2UsageCounters.key, `${bucket}:bytes`));
  });
}

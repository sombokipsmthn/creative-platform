import { withCreatorApi } from "@/lib/api/route-boundaries";
import { db } from "@/db";
import { activityEvents, activityUserState } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function POST(request: Request) {
  return withCreatorApi(request, async (_req, user) => {
    const events = await db.select({ id: activityEvents.id }).from(activityEvents).where(eq(activityEvents.creatorId, user.id));
    if (!events.length) return { markedRead: 0 };
    const now = new Date();
    await db.insert(activityUserState).values(events.map(({ id: eventId }) => ({ userId: user.id, eventId, readAt: now }))).onConflictDoUpdate({ target: [activityUserState.userId, activityUserState.eventId], set: { readAt: now, updatedAt: now } });
    return { markedRead: events.length };
  });
}

import { NextResponse } from "next/server";
import { withCreatorApi } from "@/lib/api/route-boundaries";
import { updateActivityState } from "@/lib/activity/service";
import { db } from "@/db";
import { activityEvents, activityUserState } from "@/db/schema";
import { eq } from "drizzle-orm";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  return withCreatorApi(request, async (req, user) => {
    const { id } = await context.params;
    let body: { action?: unknown; value?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }
    if (typeof body.action !== "string") return NextResponse.json({ error: "Action is required." }, { status: 400 });
    try {
      if (body.action === "read-all") {
        const events = await db.select({ id: activityEvents.id }).from(activityEvents).where(eq(activityEvents.creatorId, user.id));
        const now = new Date();
        if (events.length) await db.insert(activityUserState).values(events.map(({ id: eventId }) => ({ userId: user.id, eventId, readAt: now }))).onConflictDoUpdate({ target: [activityUserState.userId, activityUserState.eventId], set: { readAt: now, updatedAt: now } });
        return { markedRead: events.length };
      }
      const state = await updateActivityState(user.id, id, body.action, body.value);
      if (!state) return NextResponse.json({ error: "Activity not found." }, { status: 404 });
      return { state };
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Activity update failed." }, { status: 400 });
    }
  });
}
import { NextResponse } from "next/server";
import { publishActivity } from "@/lib/activity/service";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { handle, isCustomDomain, userId } = body;

    if (!handle || !userId) {
      return NextResponse.json({ error: "handle and userId are required" }, { status: 400 });
    }

    // Track portfolio view as an activity event
    await publishActivity({
      creatorId: userId,
      module: "analytics",
      eventType: "portfolio_view",
      entityType: "portfolio",
      entityId: handle,
      title: "Portfolio viewed",
      description: `Portfolio visited${isCustomDomain ? " (custom domain)" : ""}`,
      href: `/p/${handle}`,
      actorType: "analytics",
      metadata: { handle, isCustomDomain },
      idempotencyKey: `${userId}:analytics:portfolio_view:${handle}:${Date.now()}`,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Portfolio view tracking error:", error);
    return NextResponse.json({ error: "Failed to track portfolio view" }, { status: 500 });
  }
}
import { NextResponse } from "next/server";
import { withCreatorApi } from "@/lib/api/route-boundaries";
import { trackRecentAccess } from "@/lib/activity/service";

export async function POST(request: Request) {
  return withCreatorApi(request, async (req, user) => {
    let body: { entityType: string; entityId: string };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    if (!body.entityType || !body.entityId) {
      return NextResponse.json({ error: "entityType and entityId are required." }, { status: 400 });
    }

    await trackRecentAccess(user.id, body.entityType, body.entityId);
    return NextResponse.json({ success: true });
  });
}
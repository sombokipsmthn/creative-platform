import { NextResponse } from "next/server";
import { withCreatorApi } from "@/lib/api/route-boundaries";
import { trackRecentAccess } from "@/lib/activity/service";

const allowedTypes = new Set(["clients", "projects", "galleries", "quotes", "invoices", "contracts", "portfolio"]);

export async function POST(request: Request) {
  return withCreatorApi(request, async (req, user) => {
    let body: { entityType?: unknown; entityId?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }
    if (typeof body.entityType !== "string" || !allowedTypes.has(body.entityType) || typeof body.entityId !== "string" || !body.entityId.trim() || body.entityId.length > 100) {
      return NextResponse.json({ error: "Unsupported recent-access record." }, { status: 400 });
    }
    await trackRecentAccess(user.id, body.entityType, body.entityId);
    return { ok: true };
  });
}

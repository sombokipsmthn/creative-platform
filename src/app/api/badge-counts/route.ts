import { NextResponse } from "next/server";
import { withCreatorApi } from "@/lib/api/route-boundaries";
import { getBadgeCounts } from "@/lib/services/badge-counts";

export async function GET(request: Request) {
  return withCreatorApi(request, async (_request, user) => NextResponse.json(await getBadgeCounts(user.id)));
}

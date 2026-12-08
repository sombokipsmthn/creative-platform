import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { runAllAnalyticsAggregation } from "@/lib/activity/analytics";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization") ?? "";
  const expected = secret ? `Bearer ${secret}` : "";
  const authorized = Boolean(secret) && authorization.length === expected.length && timingSafeEqual(Buffer.from(authorization), Buffer.from(expected));

  if (!authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    await runAllAnalyticsAggregation();
    return NextResponse.json({ success: true, message: "Analytics aggregation completed" });
  } catch (error) {
    console.error("Analytics aggregation batch failed", { errorName: error instanceof Error ? error.name : typeof error });
    return NextResponse.json({ error: "Analytics aggregation failed" }, { status: 500 });
  }
}
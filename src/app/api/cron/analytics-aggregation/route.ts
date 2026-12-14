import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { runAllAnalyticsAggregation } from "@/lib/activity/analytics";
import { metric } from "@vercel/functions";

export async function GET(request: Request) {
  const startTime = Date.now();
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization") ?? "";
  const expected = secret ? `Bearer ${secret}` : "";
  const authorized = Boolean(secret) && authorization.length === expected.length && timingSafeEqual(Buffer.from(authorization), Buffer.from(expected));

  if (!authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    await runAllAnalyticsAggregation();
    const latency = Date.now() - startTime;
    metric("analytics_aggregation_latency_ms", latency, { success: "true" });
    return NextResponse.json({ success: true, message: "Analytics aggregation completed" });
  } catch (error) {
    const latency = Date.now() - startTime;
    metric("analytics_aggregation_latency_ms", latency, { success: "false" });
    console.error("Analytics aggregation batch failed", { errorName: error instanceof Error ? error.name : typeof error });
    return NextResponse.json({ error: "Analytics aggregation failed" }, { status: 500 });
  }
}
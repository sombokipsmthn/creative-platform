import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { sendEmail } from "@/lib/email";
import { deliverDueActivityReminders } from "@/lib/activity/service";
import { metric } from "@vercel/functions";

export async function GET(request: Request) {
  const startTime = Date.now();
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization") ?? "";
  const expected = secret ? `Bearer ${secret}` : "";
  const authorized = Boolean(secret) && authorization.length === expected.length && timingSafeEqual(Buffer.from(authorization), Buffer.from(expected));
  if (!authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const result = await deliverDueActivityReminders({ send: async (to, subject, text) => sendEmail({ to, subject, text }) });
    const latency = Date.now() - startTime;
    metric("activity_reminders_latency_ms", latency, { success: "true", processed: String(result.processed), delivered: String(result.delivered), failed: String(result.failed) });
    return NextResponse.json(result);
  } catch (error) {
    const latency = Date.now() - startTime;
    metric("activity_reminders_latency_ms", latency, { success: "false" });
    console.error("Activity reminder batch failed", { errorName: error instanceof Error ? error.name : typeof error });
    return NextResponse.json({ error: "Reminder batch failed" }, { status: 500 });
  }
}

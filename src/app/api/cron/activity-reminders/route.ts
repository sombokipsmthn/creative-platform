import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { sendEmail } from "@/lib/email";
import { deliverDueActivityReminders } from "@/lib/activity/service";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization") ?? "";
  const expected = secret ? `Bearer ${secret}` : "";
  const authorized = Boolean(secret) && authorization.length === expected.length && timingSafeEqual(Buffer.from(authorization), Buffer.from(expected));
  if (!authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const result = await deliverDueActivityReminders({ send: async (to, subject, text) => sendEmail({ to, subject, text }) });
    return NextResponse.json(result);
  } catch (error) {
    console.error("Activity reminder batch failed", { errorName: error instanceof Error ? error.name : typeof error });
    return NextResponse.json({ error: "Reminder batch failed" }, { status: 500 });
  }
}

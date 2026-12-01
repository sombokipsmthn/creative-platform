import { and, desc, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { invoices } from "@/db/schema";
import { withCreatorApi } from "@/lib/api/route-boundaries";

export async function GET(request: Request) {
  return withCreatorApi(request, async (_request, user) => {
    const params = new URL(request.url).searchParams;
    const clientId = params.get("clientId") ?? "";
    const query = params.get("q")?.trim().slice(0, 120).toLowerCase();
    if (!clientId || clientId.length > 256) {
      return NextResponse.json({ error: "Select a valid client." }, { status: 400 });
    }
    const rows = await db.select({
      id: invoices.id,
      invoiceNumber: invoices.invoiceNumber,
      title: invoices.title,
      clientId: invoices.clientId,
      total: invoices.total,
      currency: invoices.currency,
    }).from(invoices).where(and(
      eq(invoices.creatorId, user.id),
      eq(invoices.clientId, clientId),
      query ? sql`strpos(lower(concat_ws(' ', ${invoices.invoiceNumber}, ${invoices.title})), ${query}) > 0` : undefined,
    )).orderBy(desc(invoices.createdAt), desc(invoices.id)).limit(25);
    return NextResponse.json({ data: rows }, { headers: { "Cache-Control": "private, no-store" } });
  });
}

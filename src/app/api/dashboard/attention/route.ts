import { NextResponse } from "next/server";
import { and, asc, eq, gte, isNull, lt, ne, or } from "drizzle-orm";

import { db } from "@/db";
import { invoices, projects, quotes } from "@/db/schema";
import { withCreatorApi } from "@/lib/api/route-boundaries";

export async function GET(request: Request) {
  return withCreatorApi(request, async (_request, user) => {
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const nextWeek = new Date(todayStart);
    nextWeek.setDate(nextWeek.getDate() + 7);

    const [overdueInvoices, followUpQuotes, upcomingDeadlines] = await Promise.all([
      db.select({ id: invoices.id, invoiceNumber: invoices.invoiceNumber, title: invoices.title, dueDate: invoices.dueDate, total: invoices.total, currency: invoices.currency })
        .from(invoices)
        .where(and(eq(invoices.creatorId, user.id), lt(invoices.dueDate, now), ne(invoices.status, "paid"), ne(invoices.status, "cancelled")))
        .orderBy(asc(invoices.dueDate)),
      db.select({ id: quotes.id, title: quotes.title, validUntil: quotes.validUntil, total: quotes.total, currency: quotes.currency })
        .from(quotes)
        .where(and(eq(quotes.creatorId, user.id), eq(quotes.status, "sent"), or(isNull(quotes.validUntil), gte(quotes.validUntil, todayStart))))
        .orderBy(asc(quotes.validUntil)),
      db.select({ id: projects.id, name: projects.name, endDate: projects.endDate, status: projects.status })
        .from(projects)
        .where(and(eq(projects.creatorId, user.id), eq(projects.status, "active"), gte(projects.endDate, now), lt(projects.endDate, nextWeek)))
        .orderBy(asc(projects.endDate)),
    ]);

    return NextResponse.json({
      overdueInvoices: overdueInvoices.map((invoice) => ({ ...invoice, dueDate: invoice.dueDate?.toISOString() ?? null })),
      followUpQuotes: followUpQuotes.map((quote) => ({ ...quote, validUntil: quote.validUntil?.toISOString() ?? null })),
      upcomingDeadlines: upcomingDeadlines.map((project) => ({ ...project, endDate: project.endDate?.toISOString() ?? null })),
    });
  });
}

import { NextResponse } from "next/server";
import { and, count, desc, eq, gte, inArray, lt, ne, sql, sum } from "drizzle-orm";

import { db } from "@/db";
import { clients, galleries, invoices, payments, projects, quotes } from "@/db/schema";
import { withCreatorApi } from "@/lib/api/route-boundaries";

function startOfDay(date: Date) {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value;
}

function addDays(date: Date, days: number) {
  const value = new Date(date);
  value.setDate(value.getDate() + days);
  return value;
}

function startOfPeriod(date: Date, range: string) {
  const value = startOfDay(date);
  switch (range) {
    case "7d": return addDays(value, -6);
    case "90d": return addDays(value, -89);
    case "12m": value.setMonth(value.getMonth() - 11); value.setDate(1); return value;
    case "all": return new Date(0);
    case "30d":
    default: return addDays(value, -29);
  }
}

function money(value: unknown) {
  return Number(value ?? 0) || 0;
}

async function safeGalleryStats(creator: string, periodStart: Date, periodEnd: Date) {
  try {
    const [lifetime, period, statuses, recent] = await Promise.all([
      db.select({ value: count() }).from(galleries).where(eq(galleries.creatorId, creator)),
      db.select({ value: count() }).from(galleries).where(and(eq(galleries.creatorId, creator), gte(galleries.createdAt, periodStart), lt(galleries.createdAt, periodEnd))),
      db.select({ status: galleries.status, count: count() }).from(galleries).where(eq(galleries.creatorId, creator)).groupBy(galleries.status),
      db.select({ id: galleries.id, title: galleries.title, status: galleries.status, createdAt: galleries.createdAt }).from(galleries).where(eq(galleries.creatorId, creator)).orderBy(desc(galleries.updatedAt)).limit(5),
    ]);
    return { lifetime, period, statuses, recent };
  } catch (error) {
    console.warn("Dashboard gallery metrics unavailable; returning empty gallery data.", error);
    return { lifetime: [{ value: 0 }], period: [{ value: 0 }], statuses: [] as Array<{ status: string; count: number }>, recent: [] as Array<{ id: string; title: string; status: string; createdAt: Date }> };
  }
}

export async function GET(request: Request) {
  return withCreatorApi(request, async (_request, user) => {
    const creator = user.id;
    const searchParams = new URL(request.url).searchParams;
    const requestedRange = searchParams.get("range") ?? "30d";
    const range = ["7d", "30d", "90d", "12m", "all"].includes(requestedRange) ? requestedRange : "30d";
    const now = new Date();
    const periodStart = startOfPeriod(now, range);
    const periodEnd = addDays(startOfDay(now), 1);
    const galleryStats = await safeGalleryStats(creator, periodStart, periodEnd);

    const [
      clientLifetime, clientPeriod, activeClients,
      projectLifetime, projectPeriod, activeProjects, completedProjects,
      quoteLifetime, quotePeriod, quoteStatusRows, quotePeriodStatusRows, quotePeriodValues, acceptedQuoteValues,
      invoiceLifetime, invoicePeriod, invoiceStatusRows, invoicePeriodValues, receivedPaymentPeriodRows, overdueInvoices,
      recentClients, recentProjects, recentQuotes, recentInvoices,
    ] = await Promise.all([
      db.select({ value: count() }).from(clients).where(eq(clients.creatorId, creator)),
      db.select({ value: count() }).from(clients).where(and(eq(clients.creatorId, creator), gte(clients.createdAt, periodStart), lt(clients.createdAt, periodEnd))),
      db.select({ value: count() }).from(clients).where(and(eq(clients.creatorId, creator), eq(clients.status, "active"))),
      db.select({ value: count() }).from(projects).where(eq(projects.creatorId, creator)),
      db.select({ value: count() }).from(projects).where(and(eq(projects.creatorId, creator), gte(projects.createdAt, periodStart), lt(projects.createdAt, periodEnd))),
      db.select({ value: count() }).from(projects).where(and(eq(projects.creatorId, creator), eq(projects.status, "active"))),
      db.select({ value: count() }).from(projects).where(and(eq(projects.creatorId, creator), eq(projects.status, "completed"))),
      db.select({ value: count() }).from(quotes).where(eq(quotes.creatorId, creator)),
      db.select({ value: count() }).from(quotes).where(and(eq(quotes.creatorId, creator), gte(quotes.createdAt, periodStart), lt(quotes.createdAt, periodEnd))),
      db.select({ status: quotes.status, count: count() }).from(quotes).where(eq(quotes.creatorId, creator)).groupBy(quotes.status),
      db.select({ status: quotes.status, count: count() }).from(quotes).where(and(eq(quotes.creatorId, creator), gte(quotes.createdAt, periodStart), lt(quotes.createdAt, periodEnd))).groupBy(quotes.status),
      db.select({ currency: quotes.currency, value: sum(quotes.total) }).from(quotes).where(and(eq(quotes.creatorId, creator), gte(quotes.createdAt, periodStart), lt(quotes.createdAt, periodEnd))).groupBy(quotes.currency),
      db.select({ currency: quotes.currency, value: sum(quotes.total) }).from(quotes).where(and(eq(quotes.creatorId, creator), inArray(quotes.status, ["accepted", "invoiced"]))).groupBy(quotes.currency),
      db.select({ value: count() }).from(invoices).where(eq(invoices.creatorId, creator)),
      db.select({ value: count() }).from(invoices).where(and(eq(invoices.creatorId, creator), gte(invoices.createdAt, periodStart), lt(invoices.createdAt, periodEnd))),
      db.select({ status: invoices.status, count: count() }).from(invoices).where(eq(invoices.creatorId, creator)).groupBy(invoices.status),
      db.select({ currency: invoices.currency, value: sum(invoices.total) }).from(invoices).where(and(eq(invoices.creatorId, creator), gte(invoices.createdAt, periodStart), lt(invoices.createdAt, periodEnd))).groupBy(invoices.currency),
      db.select({ amount: payments.amount, currency: payments.currency, paidAt: payments.paidAt }).from(payments).where(and(eq(payments.creatorId, creator), eq(payments.status, "confirmed"), gte(payments.paidAt, periodStart), lt(payments.paidAt, periodEnd))),
      db.select({ value: count() }).from(invoices).where(and(eq(invoices.creatorId, creator), lt(invoices.dueDate, now), ne(invoices.status, "paid"), ne(invoices.status, "cancelled"))),
      db.select({ id: clients.id, name: clients.name, createdAt: clients.createdAt }).from(clients).where(eq(clients.creatorId, creator)).orderBy(desc(clients.createdAt)).limit(5),
      db.select({ id: projects.id, name: projects.name, status: projects.status, createdAt: projects.createdAt }).from(projects).where(eq(projects.creatorId, creator)).orderBy(desc(projects.updatedAt)).limit(5),
      db.select({ id: quotes.id, title: quotes.title, status: quotes.status, total: quotes.total, currency: quotes.currency, createdAt: quotes.createdAt }).from(quotes).where(eq(quotes.creatorId, creator)).orderBy(desc(quotes.updatedAt)).limit(5),
      db.select({ id: invoices.id, invoiceNumber: invoices.invoiceNumber, title: invoices.title, status: invoices.status, total: invoices.total, currency: invoices.currency, createdAt: invoices.createdAt }).from(invoices).where(eq(invoices.creatorId, creator)).orderBy(desc(invoices.updatedAt)).limit(5),
    ]);

    const quoteStatuses = Object.fromEntries(quoteStatusRows.map((row) => [row.status, Number(row.count)]));
    const periodQuoteStatuses = Object.fromEntries(quotePeriodStatusRows.map((row) => [row.status, Number(row.count)]));
    const invoiceStatuses = Object.fromEntries(invoiceStatusRows.map((row) => [row.status, Number(row.count)]));
    const galleryStatuses = Object.fromEntries(galleryStats.statuses.map((row) => [row.status, Number(row.count)]));
    const wonQuotes = (quoteStatuses.accepted ?? 0) + (quoteStatuses.invoiced ?? 0);
    const decisionQuotes = wonQuotes + (quoteStatuses.rejected ?? 0);
    const quoteConversionRate = decisionQuotes ? Math.round((wonQuotes / decisionQuotes) * 100) : 0;

    const activity = [
      ...recentClients.map((item) => ({ id: `client-${item.id}`, type: "client" as const, title: "New client", description: item.name, date: item.createdAt })),
      ...recentProjects.map((item) => ({ id: `project-${item.id}`, type: "project" as const, title: `Project ${item.status}`, description: item.name, date: item.createdAt })),
      ...recentQuotes.map((item) => ({ id: `quote-${item.id}`, type: "quote" as const, title: `Quote ${item.status}`, description: item.title, date: item.createdAt })),
      ...recentInvoices.map((item) => ({ id: `invoice-${item.id}`, type: "invoice" as const, title: `Invoice ${item.invoiceNumber || item.title}`, description: item.title, date: item.createdAt })),
      ...galleryStats.recent.map((item) => ({ id: `gallery-${item.id}`, type: "gallery" as const, title: `Gallery ${item.status}`, description: item.title, date: item.createdAt })),
    ].sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 8).map((item) => ({ ...item, date: item.date.toISOString() }));

    const monthlyPayments = new Map<string, number>();
    for (const payment of receivedPaymentPeriodRows) {
      const month = `${payment.paidAt.getFullYear()}-${String(payment.paidAt.getMonth() + 1).padStart(2, "0")}`;
      const key = `${month}:${payment.currency}`;
      monthlyPayments.set(key, (monthlyPayments.get(key) ?? 0) + Number(payment.amount ?? 0));
    }

    const monthlyPaymentRows = Array.from(monthlyPayments.entries()).map(([key, total]) => {
      const [month, currency] = key.split(":");
      const [year, monthNumber] = month.split("-").map(Number);
      const monthStart = new Date(year, monthNumber - 1, 1);
      const monthEnd = new Date(year, monthNumber, 0, 23, 59, 59, 999);
      const windowStart = new Date(Math.max(monthStart.getTime(), periodStart.getTime()));
      const windowEnd = new Date(Math.min(monthEnd.getTime(), periodEnd.getTime() - 1));
      const toDateInput = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      return { month, currency, total, windowStart: toDateInput(windowStart), windowEnd: toDateInput(windowEnd) };
    });

    const currencyTotals = (paymentsForPeriod: typeof receivedPaymentPeriodRows) => Array.from(
      paymentsForPeriod.reduce((totals, payment) => totals.set(payment.currency, (totals.get(payment.currency) ?? 0) + Number(payment.amount ?? 0)), new Map<string, number>()).entries(),
    ).map(([currency, value]) => ({ currency, value }));

    return NextResponse.json({
      range,
      period: { start: periodStart.toISOString(), end: periodEnd.toISOString() },
      monthlyPayments: monthlyPaymentRows,
      overview: {
        clients: Number(clientLifetime[0]?.value ?? 0), newClients: Number(clientPeriod[0]?.value ?? 0), activeClients: Number(activeClients[0]?.value ?? 0),
        projects: Number(projectLifetime[0]?.value ?? 0), newProjects: Number(projectPeriod[0]?.value ?? 0), activeProjects: Number(activeProjects[0]?.value ?? 0), completedProjects: Number(completedProjects[0]?.value ?? 0),
        quotes: Number(quoteLifetime[0]?.value ?? 0), newQuotes: Number(quotePeriod[0]?.value ?? 0),
        invoices: Number(invoiceLifetime[0]?.value ?? 0), newInvoices: Number(invoicePeriod[0]?.value ?? 0),
        galleries: Number(galleryStats.lifetime[0]?.value ?? 0), newGalleries: Number(galleryStats.period[0]?.value ?? 0),
      },
      finance: {
        periodQuotedValues: quotePeriodValues.map((row) => ({ currency: row.currency, value: money(row.value) })),
        acceptedQuoteValues: acceptedQuoteValues.map((row) => ({ currency: row.currency, value: money(row.value) })),
        periodInvoicedValues: invoicePeriodValues.map((row) => ({ currency: row.currency, value: money(row.value) })),
        periodPaidValues: currencyTotals(receivedPaymentPeriodRows),
        overdueInvoices: Number(overdueInvoices[0]?.value ?? 0),
      },
      quotes: { statuses: quoteStatuses, periodStatuses: periodQuoteStatuses, conversionRate: quoteConversionRate },
      invoices: { statuses: invoiceStatuses },
      galleries: { statuses: galleryStatuses },
      attention: {
        overdueInvoices: Number(overdueInvoices[0]?.value ?? 0), pendingQuotes: (quoteStatuses.sent ?? 0) + (quoteStatuses.draft ?? 0),
        activeProjects: Number(activeProjects[0]?.value ?? 0), activeGalleries: (galleryStatuses.active ?? 0) + (galleryStatuses.published ?? 0),
      },
      activity,
    });
  });
}

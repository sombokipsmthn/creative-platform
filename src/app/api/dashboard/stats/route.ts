import { NextResponse } from "next/server";
import { and, count, desc, eq, gte, lt, ne, sql, sum } from "drizzle-orm";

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
    case "7d":
      return addDays(value, -6);
    case "90d":
      return addDays(value, -89);
    case "12m":
      value.setMonth(value.getMonth() - 11);
      value.setDate(1);
      return value;
    case "all":
      return new Date(0);
    case "30d":
    default:
      return addDays(value, -29);
  }
}

function money(value: unknown) {
  return Number(value ?? 0) || 0;
}

async function safeGalleryStats(creator: string, periodStart: Date, periodEnd: Date) {
  try {
    const [statuses, recent] = await Promise.all([
      db.select({
        status: galleries.status,
        count: count(),
        periodCount: sql<number>`count(*) filter (where ${gte(galleries.createdAt, periodStart)} and ${lt(galleries.createdAt, periodEnd)})`.mapWith(Number),
      }).from(galleries).where(eq(galleries.creatorId, creator)).groupBy(galleries.status),
      db.select({ id: galleries.id, title: galleries.title, status: galleries.status, createdAt: galleries.createdAt })
        .from(galleries).where(eq(galleries.creatorId, creator)).orderBy(desc(galleries.updatedAt)).limit(5),
    ]);
    return {
      lifetime: statuses.reduce((total, row) => total + row.count, 0),
      period: statuses.reduce((total, row) => total + row.periodCount, 0),
      statuses,
      recent,
    };
  } catch (error) {
    console.warn("Dashboard gallery metrics unavailable; returning empty gallery data.", error);
    return { lifetime: 0, period: 0, statuses: [] as Array<{ status: string; count: number }>, recent: [] as Array<{ id: string; title: string; status: string; createdAt: Date }> };
  }
}

function startOfMonth(date: Date) {
  const value = new Date(date);
  value.setDate(1);
  value.setHours(0, 0, 0, 0);
  return value;
}

function subMonths(date: Date, months: number) {
  const value = new Date(date);
  value.setMonth(value.getMonth() - months);
  return value;
}

async function getRevenueTrend(creator: string, months: number = 12) {
  const end = startOfMonth(new Date());
  const start = subMonths(end, months - 1);

  const paidInvoices = await db
    .select({
      paidAt: payments.paidAt,
      amount: payments.amount,
    })
    .from(payments)
    .where(
      and(
        eq(payments.creatorId, creator),
        eq(payments.status, "confirmed"),
        gte(payments.paidAt, start),
        lt(payments.paidAt, addDays(end, 1))
      )
    );

  // Aggregate by month
  const monthlyMap = new Map<string, number>();
  for (let i = 0; i < months; i++) {
    const monthDate = new Date(start);
    monthDate.setMonth(start.getMonth() + i);
    const key = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}`;
    monthlyMap.set(key, 0);
  }

  paidInvoices.forEach(({ paidAt, amount }) => {
    if (!paidAt) return;
    const date = new Date(paidAt);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const current = monthlyMap.get(key) ?? 0;
    monthlyMap.set(key, current + Number(amount ?? 0));
  });

  return Array.from(monthlyMap.entries()).map(([month, value]) => ({
    month,
    value,
  }));
}

export async function GET(request: Request) {
  return withCreatorApi(request, async (_request, user) => {
    const creator = user.id;

    const { searchParams } = new URL(request.url);
    const requestedRange = searchParams.get("range") ?? "30d";
    const range = ["7d", "30d", "90d", "12m", "all"].includes(requestedRange)
      ? requestedRange
      : "30d";
    const includeTrend = searchParams.get("trend") === "true";

    const now = new Date();
    const periodStart = startOfPeriod(now, range);
    const periodEnd = addDays(startOfDay(now), 1);
    if (searchParams.get("view") === "trend") {
      return NextResponse.json({ revenueTrend: await getRevenueTrend(creator, 12) });
    }

    // Fetch trend data if requested
    const revenueTrendPromise = includeTrend ? getRevenueTrend(creator, 12) : Promise.resolve(null);

    const [
      revenueTrend,
      galleryStats,
      [clientStats],
      projectStats,
      quoteStats,
      invoiceStats,
      [periodPayments],
      recentClients,
      recentProjects,
      recentQuotes,
      recentInvoices,
    ] = await Promise.all([
      revenueTrendPromise,
      safeGalleryStats(creator, periodStart, periodEnd),
      db.select({
        count: count(),
        periodCount: sql<number>`count(*) filter (where ${gte(clients.createdAt, periodStart)} and ${lt(clients.createdAt, periodEnd)})`.mapWith(Number),
        activeCount: sql<number>`count(*) filter (where ${clients.status} = 'active')`.mapWith(Number),
      }).from(clients).where(eq(clients.creatorId, creator)),
      db.select({
        status: projects.status,
        count: count(),
        periodCount: sql<number>`count(*) filter (where ${gte(projects.createdAt, periodStart)} and ${lt(projects.createdAt, periodEnd)})`.mapWith(Number),
      }).from(projects).where(eq(projects.creatorId, creator)).groupBy(projects.status),
      db.select({
        status: quotes.status,
        count: count(),
        periodCount: sql<number>`count(*) filter (where ${gte(quotes.createdAt, periodStart)} and ${lt(quotes.createdAt, periodEnd)})`.mapWith(Number),
        periodValue: sql<number>`coalesce(sum(${quotes.total}) filter (where ${gte(quotes.createdAt, periodStart)} and ${lt(quotes.createdAt, periodEnd)}), 0)`.mapWith(Number),
        statusValue: sql<number>`coalesce(sum(${quotes.total}), 0)`.mapWith(Number),
      }).from(quotes).where(eq(quotes.creatorId, creator)).groupBy(quotes.status),
      db.select({
        status: invoices.status,
        count: count(),
        periodCount: sql<number>`count(*) filter (where ${gte(invoices.createdAt, periodStart)} and ${lt(invoices.createdAt, periodEnd)})`.mapWith(Number),
        periodValue: sql<number>`coalesce(sum(${invoices.total}) filter (where ${gte(invoices.createdAt, periodStart)} and ${lt(invoices.createdAt, periodEnd)}), 0)`.mapWith(Number),
        overdueCount: sql<number>`count(*) filter (where ${lt(invoices.dueDate, now)} and ${ne(invoices.status, "paid")} and ${ne(invoices.status, "cancelled")})`.mapWith(Number),
      }).from(invoices).where(eq(invoices.creatorId, creator)).groupBy(invoices.status),
      db.select({ value: sum(payments.amount) }).from(payments).where(and(eq(payments.creatorId, creator), eq(payments.status, "confirmed"), gte(payments.paidAt, periodStart), lt(payments.paidAt, periodEnd))),
      db.select({ id: clients.id, name: clients.name, createdAt: clients.createdAt }).from(clients).where(eq(clients.creatorId, creator)).orderBy(desc(clients.createdAt)).limit(5),
      db.select({ id: projects.id, name: projects.name, status: projects.status, createdAt: projects.createdAt }).from(projects).where(eq(projects.creatorId, creator)).orderBy(desc(projects.updatedAt)).limit(5),
      db.select({ id: quotes.id, title: quotes.title, status: quotes.status, createdAt: quotes.createdAt }).from(quotes).where(eq(quotes.creatorId, creator)).orderBy(desc(quotes.updatedAt)).limit(5),
      db.select({ id: invoices.id, invoiceNumber: invoices.invoiceNumber, title: invoices.title, createdAt: invoices.createdAt }).from(invoices).where(eq(invoices.creatorId, creator)).orderBy(desc(invoices.updatedAt)).limit(5),
    ]);
    const activeProjects = projectStats.find((row) => row.status === "active")?.count ?? 0;
    const overdueInvoices = invoiceStats.reduce((total, row) => total + row.overdueCount, 0);

    const quoteStatuses = Object.fromEntries(quoteStats.map((row) => [row.status, Number(row.count)]));
    const invoiceStatuses = Object.fromEntries(invoiceStats.map((row) => [row.status, Number(row.count)]));
    const galleryStatuses = Object.fromEntries(galleryStats.statuses.map((row) => [row.status, Number(row.count)]));

    const acceptedQuotes = quoteStatuses.accepted ?? 0;
    const decisionQuotes = (quoteStatuses.sent ?? 0) + (quoteStatuses.accepted ?? 0) + (quoteStatuses.rejected ?? 0) + (quoteStatuses.invoiced ?? 0);
    const quoteConversionRate = decisionQuotes > 0 ? Math.round((acceptedQuotes / decisionQuotes) * 100) : 0;

    const activity = [
      ...recentClients.map((item) => ({ id: `client-${item.id}`, type: "client" as const, title: "New client", description: item.name, date: item.createdAt })),
      ...recentProjects.map((item) => ({ id: `project-${item.id}`, type: "project" as const, title: `Project ${item.status}`, description: item.name, date: item.createdAt })),
      ...recentQuotes.map((item) => ({ id: `quote-${item.id}`, type: "quote" as const, title: `Quote ${item.status}`, description: item.title, date: item.createdAt })),
      ...recentInvoices.map((item) => ({ id: `invoice-${item.id}`, type: "invoice" as const, title: `Invoice ${item.invoiceNumber || item.title}`, description: item.title, date: item.createdAt })),
      ...galleryStats.recent.map((item) => ({ id: `gallery-${item.id}`, type: "gallery" as const, title: `Gallery ${item.status}`, description: item.title, date: item.createdAt })),
    ].sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 8).map((item) => ({ ...item, date: item.date.toISOString() }));

    return NextResponse.json({
      range,
      period: { start: periodStart.toISOString(), end: periodEnd.toISOString() },
      overview: {
        clients: clientStats?.count ?? 0,
        newClients: clientStats?.periodCount ?? 0,
        activeClients: clientStats?.activeCount ?? 0,
        projects: projectStats.reduce((total, row) => total + row.count, 0),
        newProjects: projectStats.reduce((total, row) => total + row.periodCount, 0),
        activeProjects: activeProjects,
        completedProjects: projectStats.find((row) => row.status === "completed")?.count ?? 0,
        quotes: quoteStats.reduce((total, row) => total + row.count, 0),
        newQuotes: quoteStats.reduce((total, row) => total + row.periodCount, 0),
        invoices: invoiceStats.reduce((total, row) => total + row.count, 0),
        newInvoices: invoiceStats.reduce((total, row) => total + row.periodCount, 0),
        galleries: galleryStats.lifetime,
        newGalleries: galleryStats.period,
      },
      finance: {
        periodQuotedValue: quoteStats.reduce((total, row) => total + row.periodValue, 0),
        acceptedQuoteValue: quoteStats.find((row) => row.status === "accepted")?.statusValue ?? 0,
        periodInvoicedValue: invoiceStats.reduce((total, row) => total + row.periodValue, 0),
        periodPaidValue: money(periodPayments?.value),
        overdueInvoices: overdueInvoices,
      },
      quotes: { statuses: quoteStatuses, conversionRate: quoteConversionRate },
      invoices: { statuses: invoiceStatuses },
      galleries: { statuses: galleryStatuses },
      attention: {
        overdueInvoices: overdueInvoices,
        pendingQuotes: (quoteStatuses.sent ?? 0) + (quoteStatuses.draft ?? 0),
        activeProjects: activeProjects,
        activeGalleries: (galleryStatuses.active ?? 0) + (galleryStatuses.published ?? 0),
      },
      activity,
      revenueTrend,
    });
  });
}

import { NextResponse } from "next/server";
import { and, count, desc, eq, gte, inArray, lt, ne, sql, sum } from "drizzle-orm";

import { db } from "@/db";
import { clients, galleries, invoices, payments, projects, quotes } from "@/db/schema";
import { withCreatorApi } from "@/lib/api/route-boundaries";
import { getActivityFeed } from "@/lib/activity/service";
import { mapDashboardSummary } from "@/lib/dashboard/stats-mapping";
import { metric } from "@vercel/functions";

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
    const [lifetime, period, statuses] = await Promise.all([
      db.select({ value: count() }).from(galleries).where(eq(galleries.creatorId, creator)),
      db.select({ value: count() }).from(galleries).where(and(eq(galleries.creatorId, creator), gte(galleries.createdAt, periodStart), lt(galleries.createdAt, periodEnd))),
      db.select({ status: galleries.status, count: count() }).from(galleries).where(eq(galleries.creatorId, creator)).groupBy(galleries.status),
    ]);
    return { lifetime, period, statuses };
  } catch (error) {
    console.warn("Dashboard gallery metrics unavailable; returning empty gallery data.", error);
    return { lifetime: [{ value: 0 }], period: [{ value: 0 }], statuses: [] as Array<{ status: string; count: number }> };
  }
}

export async function GET(request: Request) {
  const startedAt = performance.now();
  const response = await withCreatorApi(request, async (_request, user) => {
    const creator = user.id;
    const searchParams = new URL(request.url).searchParams;
    const requestedRange = searchParams.get("range") ?? "30d";
    const range = ["7d", "30d", "90d", "12m", "all"].includes(requestedRange) ? requestedRange : "30d";
    const now = new Date();
    const periodStart = startOfPeriod(now, range);
    const periodEnd = addDays(startOfDay(now), 1);
    const [galleryStats, summaryRows, receivedPaymentPeriodRows, unifiedActivity] = await Promise.all([
      safeGalleryStats(creator, periodStart, periodEnd),
      db.execute(sql`
        SELECT
          (SELECT count(*) FROM clients WHERE creator_id = ${creator}) AS clients_total,
          (SELECT count(*) FROM clients WHERE creator_id = ${creator} AND created_at >= ${periodStart} AND created_at < ${periodEnd}) AS clients_new,
          (SELECT count(*) FROM clients WHERE creator_id = ${creator} AND status = 'active') AS clients_active,
          (SELECT count(*) FROM projects WHERE creator_id = ${creator}) AS projects_total,
          (SELECT count(*) FROM projects WHERE creator_id = ${creator} AND created_at >= ${periodStart} AND created_at < ${periodEnd}) AS projects_new,
          (SELECT count(*) FROM projects WHERE creator_id = ${creator} AND status = 'active') AS projects_active,
          (SELECT count(*) FROM projects WHERE creator_id = ${creator} AND status = 'completed') AS projects_completed,
          (SELECT count(*) FROM quotes WHERE creator_id = ${creator}) AS quotes_total,
          (SELECT count(*) FROM quotes WHERE creator_id = ${creator} AND created_at >= ${periodStart} AND created_at < ${periodEnd}) AS quotes_new,
          (SELECT COALESCE(jsonb_object_agg(status, total), '{}'::jsonb) FROM (SELECT status, count(*) AS total FROM quotes WHERE creator_id = ${creator} GROUP BY status) quote_status) AS quote_statuses,
          (SELECT COALESCE(jsonb_object_agg(status, total), '{}'::jsonb) FROM (SELECT status, count(*) AS total FROM quotes WHERE creator_id = ${creator} AND created_at >= ${periodStart} AND created_at < ${periodEnd} GROUP BY status) quote_period_status) AS quote_period_statuses,
          (SELECT COALESCE(jsonb_agg(jsonb_build_object('currency', currency, 'value', total)), '[]'::jsonb) FROM (SELECT currency, sum(total) AS total FROM quotes WHERE creator_id = ${creator} AND created_at >= ${periodStart} AND created_at < ${periodEnd} GROUP BY currency) quote_values) AS quote_period_values,
          (SELECT COALESCE(jsonb_agg(jsonb_build_object('currency', currency, 'value', total)), '[]'::jsonb) FROM (SELECT currency, sum(total) AS total FROM quotes WHERE creator_id = ${creator} AND status IN ('accepted','invoiced') GROUP BY currency) accepted_quote_values) AS accepted_quote_values,
          (SELECT count(*) FROM invoices WHERE creator_id = ${creator}) AS invoices_total,
          (SELECT count(*) FROM invoices WHERE creator_id = ${creator} AND created_at >= ${periodStart} AND created_at < ${periodEnd}) AS invoices_new,
          (SELECT COALESCE(jsonb_object_agg(status, total), '{}'::jsonb) FROM (SELECT status, count(*) AS total FROM invoices WHERE creator_id = ${creator} GROUP BY status) invoice_status) AS invoice_statuses,
          (SELECT COALESCE(jsonb_agg(jsonb_build_object('currency', currency, 'value', total)), '[]'::jsonb) FROM (SELECT currency, sum(total) AS total FROM invoices WHERE creator_id = ${creator} AND created_at >= ${periodStart} AND created_at < ${periodEnd} GROUP BY currency) invoice_values) AS invoice_period_values,
          (SELECT count(*) FROM invoices WHERE creator_id = ${creator} AND due_date < ${now} AND status NOT IN ('paid','cancelled')) AS overdue_invoices
      `),
      db.select({ amount: payments.amount, currency: payments.currency, paidAt: payments.paidAt }).from(payments).where(and(eq(payments.creatorId, creator), eq(payments.status, "confirmed"), gte(payments.paidAt, periodStart), lt(payments.paidAt, periodEnd))),
      getActivityFeed(creator, new URLSearchParams({ limit: "5" })),
    ]);
    const summary = mapDashboardSummary(summaryRows.rows[0] as Record<string, unknown>);
    const { quoteStatuses, periodQuoteStatuses, invoiceStatuses, quotePeriodValues, acceptedQuoteValues, invoicePeriodValues } = summary;
    const galleryStatuses = Object.fromEntries(galleryStats.statuses.map((row) => [row.status, Number(row.count)]));
    const wonQuotes = (quoteStatuses.accepted ?? 0) + (quoteStatuses.invoiced ?? 0);
    const decisionQuotes = wonQuotes + (quoteStatuses.rejected ?? 0);
    const quoteConversionRate = decisionQuotes ? Math.round((wonQuotes / decisionQuotes) * 100) : 0;

    const activity = unifiedActivity.items.map((item) => ({ id: item.id, type: item.module, title: item.title, description: item.description ?? item.module, date: item.createdAt }));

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

    const response = NextResponse.json({
      range,
      period: { start: periodStart.toISOString(), end: periodEnd.toISOString() },
      monthlyPayments: monthlyPaymentRows,
      overview: {
        ...summary.overview,
        galleries: Number(galleryStats.lifetime[0]?.value ?? 0), newGalleries: Number(galleryStats.period[0]?.value ?? 0),
      },
      finance: {
        periodQuotedValues: quotePeriodValues.map((row) => ({ currency: row.currency, value: money(row.value) })),
        acceptedQuoteValues: acceptedQuoteValues.map((row) => ({ currency: row.currency, value: money(row.value) })),
        periodInvoicedValues: invoicePeriodValues.map((row) => ({ currency: row.currency, value: money(row.value) })),
        periodPaidValues: currencyTotals(receivedPaymentPeriodRows),
        overdueInvoices: summary.overdueInvoices,
      },
      quotes: { statuses: quoteStatuses, periodStatuses: periodQuoteStatuses, conversionRate: quoteConversionRate },
      invoices: { statuses: invoiceStatuses },
      galleries: { statuses: galleryStatuses },
      attention: {
        overdueInvoices: summary.overdueInvoices, pendingQuotes: (quoteStatuses.sent ?? 0) + (quoteStatuses.draft ?? 0),
        activeProjects: summary.overview.activeProjects, activeGalleries: (galleryStatuses.active ?? 0) + (galleryStatuses.published ?? 0),
      },
      activity,
    });

    // Record dashboard stats latency metric
    const dashboardLatency = performance.now() - startedAt;
    metric("dashboard_stats_latency_ms", dashboardLatency, { userId: user.id, range: requestedRange });

    response.headers.set("Server-Timing", `dashboard;dur=${dashboardLatency.toFixed(1)}`);
    return response;
  });
  return response;
}
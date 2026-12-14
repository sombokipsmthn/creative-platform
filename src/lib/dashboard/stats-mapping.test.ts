import { describe, expect, it } from "vitest";
import { mapDashboardSummary } from "@/lib/dashboard/stats-mapping";

describe("dashboard summary mapping", () => {
  it("normalizes counts, status maps and currency totals from SQL JSON values", () => {
    expect(mapDashboardSummary({ clients_total: "8", projects_active: "3", quote_statuses: { accepted: "2" }, quote_period_statuses: null, invoice_statuses: { paid: 1 }, quote_period_values: [{ currency: "KES", value: "500" }], accepted_quote_values: [], invoice_period_values: null, overdue_invoices: "1" })).toEqual({
      overview: { clients: 8, newClients: 0, activeClients: 0, projects: 0, newProjects: 0, activeProjects: 3, completedProjects: 0, quotes: 0, newQuotes: 0, invoices: 0, newInvoices: 0 },
      quoteStatuses: { accepted: 2 }, periodQuoteStatuses: {}, invoiceStatuses: { paid: 1 },
      quotePeriodValues: [{ currency: "KES", value: "500" }], acceptedQuoteValues: [], invoicePeriodValues: [], overdueInvoices: 1,
    });
  });

  it("keeps numeric values from empty or null aggregate JSON as zero", () => {
    expect(mapDashboardSummary({ quote_statuses: null, invoice_statuses: null, overdue_invoices: null }).quoteStatuses).toEqual({});
    expect(mapDashboardSummary({ overdue_invoices: null }).overdueInvoices).toBe(0);
  });
});

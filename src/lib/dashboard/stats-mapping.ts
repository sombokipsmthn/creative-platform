export type DashboardSummaryRow = Record<string, unknown>;

export function mapDashboardSummary(summary: DashboardSummaryRow) {
  const statuses = (value: unknown) => Object.fromEntries(
    Object.entries((value ?? {}) as Record<string, unknown>).map(([key, total]) => [key, Number(total)]),
  );
  const values = (value: unknown) => (Array.isArray(value) ? value : []) as Array<{ currency: string; value: unknown }>;
  const numeric = (value: unknown) => Number(value ?? 0);
  return {
    overview: {
      clients: numeric(summary.clients_total),
      newClients: numeric(summary.clients_new),
      activeClients: numeric(summary.clients_active),
      projects: numeric(summary.projects_total),
      newProjects: numeric(summary.projects_new),
      activeProjects: numeric(summary.projects_active),
      completedProjects: numeric(summary.projects_completed),
      quotes: numeric(summary.quotes_total),
      newQuotes: numeric(summary.quotes_new),
      invoices: numeric(summary.invoices_total),
      newInvoices: numeric(summary.invoices_new),
    },
    quoteStatuses: statuses(summary.quote_statuses),
    periodQuoteStatuses: statuses(summary.quote_period_statuses),
    invoiceStatuses: statuses(summary.invoice_statuses),
    quotePeriodValues: values(summary.quote_period_values),
    acceptedQuoteValues: values(summary.accepted_quote_values),
    invoicePeriodValues: values(summary.invoice_period_values),
    overdueInvoices: numeric(summary.overdue_invoices),
  };
}

'use client';

import { useCallback, useEffect, useDeferredValue, useState } from 'react';
import { CalendarDots as CalendarDays, CheckCircle as CheckCircle2, CreditCard, Funnel as Filter, CircleNotch as Loader2, Plus, MagnifyingGlass as Search, Wallet, X, ArrowsClockwise as RefreshCw } from "@phosphor-icons/react";
import { AdminPageHeader } from '@/components/ui/AdminPageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import StatusBadge from '@/components/admin/StatusBadge';
import AdminDataTable from '@/components/admin/AdminDataTable';
import { AdminResourceToolbar, type AdminFilterConfig, type AdminToolbarAction } from '@/components/admin/AdminResourceToolbar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type Client = { id: string; name: string; company?: string | null };
type Project = { id: string; name: string; clientId?: string | null };
type Invoice = { id: string; invoiceNumber: string; title: string; total: number; currency: string; clientId: string };
type PaymentRow = { payment: { id: string; amount: number; currency: string; method: string; status: string; paidAt: string; reference: string; transactionReference?: string | null }; invoice?: Invoice | null; client: Client };
type Row = PaymentRow & { id: string };
type Summary = { receivedThisMonth: Record<string, number>; outstandingByCurrency: Record<string, number>; awaitingPayment: number; paymentsRecorded: number; currencies: string[] };

const methods = [{ value: 'mpesa', label: 'M-Pesa' }, { value: 'bank_transfer', label: 'Bank transfer' }, { value: 'cash', label: 'Cash' }, { value: 'card', label: 'Card recorded externally' }, { value: 'cheque', label: 'Cheque' }, { value: 'other', label: 'Other' }];
const statuses = [{ value: 'confirmed', label: 'Received' }, { value: 'pending_verification', label: 'Pending verification' }, { value: 'failed', label: 'Failed' }, { value: 'refunded', label: 'Refunded' }, { value: 'reversed', label: 'Reversed' }];

function money(value: number, currency: string) { return `${currency} ${value.toLocaleString('en-KE')}`; }
function label(value: string) { return value.replaceAll('_', ' ').replace(/\b\w/g, (part) => part.toUpperCase()); }
function responseData<T>(value: unknown): T[] { if (Array.isArray(value)) return value as T[]; const record = value as { data?: T[]; items?: T[] } | null; return record?.data ?? record?.items ?? []; }
function paymentRows(value: unknown): Row[] { return responseData<PaymentRow>(value).map((row) => ({ ...row, id: row.payment.id })); }

export default function PaymentsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [clientInvoices, setInvoices] = useState<Invoice[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [invoiceLoading, setInvoiceLoading] = useState(false);
  const [invoiceError, setInvoiceError] = useState(false);
  const [lookupError, setLookupError] = useState(false);
  const [lookupPending, setLookupPending] = useState(false);
  const [lookupRetry, setLookupRetry] = useState(0);
  const deferredInvoiceSearch = useDeferredValue(invoiceSearch);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({ clientId: '', projectId: '', invoiceId: '', amount: '', currency: 'KES', paidAt: new Date().toISOString().slice(0, 10), method: 'mpesa', status: 'confirmed', transactionReference: '', notes: '' });
  const [filters, setFilters] = useState({ search: '', method: '', status: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 25, total: 0 });

  function changeFilters(next: typeof filters) {
    setPage(1);
    setFilters(next);
  }

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    try {
      const query = new URLSearchParams({ page: String(page) });
      for (const [key, value] of Object.entries(filters)) {
        if (value) query.set(key, value);
      }
      const response = await fetch(`/api/payments?${query}`, { cache: 'no-store', signal });
      if (!response.ok) throw new Error('Payments could not be loaded.');
      const data = await response.json();
      if (signal?.aborted) return;
      setRows(paymentRows(data));
      setPagination(data.pagination);
    } catch (cause) {
      if (!signal?.aborted) setError(cause instanceof Error ? cause.message : 'Payments could not be loaded.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [filters, page]);

  const loadSummary = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch('/api/payments?view=summary', { cache: 'no-store', signal });
      if (!response.ok) throw new Error('Payment summary could not be loaded.');
      const data = await response.json();
      if (!signal?.aborted) setSummary(data);
    } catch (cause) {
      if (!signal?.aborted) setSummary(null);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => void load(controller.signal), filters.search ? 250 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [filters.search, load]);

  useEffect(() => {
    const controller = new AbortController();
    void loadSummary(controller.signal);
    return () => controller.abort();
  }, [loadSummary]);

  useEffect(() => {
    if (!formOpen) return;
    const controller = new AbortController();
    async function loadOptions() {
      setLookupPending(true);
      setLookupError(false);
      try {
        const options = { cache: 'no-store' as const, signal: controller.signal };
        const [clientsResponse, projectsResponse] = await Promise.all([fetch('/api/clients', options), fetch('/api/projects', options)]);
        if (!clientsResponse.ok || !projectsResponse.ok) throw new Error();
        const [clientData, projectData] = await Promise.all([clientsResponse.json(), projectsResponse.json()]);
        if (controller.signal.aborted) return;
        setClients(responseData<Client>(clientData));
        setProjects(responseData<Project>(projectData));
      } catch {
        if (!controller.signal.aborted) setLookupError(true);
      } finally {
        if (!controller.signal.aborted) setLookupPending(false);
      }
    }
    void loadOptions();
    return () => controller.abort();
  }, [formOpen, lookupRetry]);

  useEffect(() => {
    if (!formOpen || !form.clientId) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ clientId: form.clientId, q: deferredInvoiceSearch });
    const timeout = window.setTimeout(async () => {
      setInvoiceLoading(true);
      setInvoiceError(false);
      try {
        const response = await fetch(`/api/payments/invoice-options?${params}`, { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted) setInvoices(responseData<Invoice>(data));
      } catch {
        if (!controller.signal.aborted) setInvoiceError(true);
      } finally {
        if (!controller.signal.aborted) setInvoiceLoading(false);
      }
    }, deferredInvoiceSearch ? 250 : 0);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [formOpen, form.clientId, deferredInvoiceSearch, lookupRetry]);

  const currencies = summary?.currencies ?? ['KES'];

  function openForm() { setFormError(''); setFormOpen(true); }
  function updateForm(key: string, value: string) {
    const invoice = key === 'invoiceId' ? clientInvoices.find((item) => item.id === value) ?? null : null;
    if (key === 'clientId') {
      setInvoices([]);
      setInvoiceSearch('');
      setInvoiceLoading(Boolean(value));
    }
    if (key === 'clientId' || key === 'invoiceId') setSelectedInvoice(invoice);
    setForm((current) => ({
      ...current,
      [key]: value,
      ...(key === 'clientId' ? { invoiceId: '', projectId: '' } : {}),
      ...(invoice ? { currency: invoice.currency } : {}),
    }));
  }
  async function paymentAction(id: string, action: 'verify' | 'refund' | 'reverse') {
    const reason = action === 'verify' ? undefined : window.prompt(`Reason for ${action}`);
    if (action !== 'verify' && !reason?.trim()) return;
    const response = await fetch(`/api/payments/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...(reason ? { reason } : {}) }) });
    if (!response.ok) { const data = await response.json().catch(() => null); setError(data?.error || `Payment could not be ${action}d.`); return; }
    await Promise.all([load(), loadSummary()]);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setFormError('');
    try { const response = await fetch('/api/payments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, amount: Math.round(Number(form.amount)) }) }); const data = await response.json().catch(() => null); if (!response.ok) throw new Error(data?.error || 'Payment could not be recorded.'); setFormOpen(false); await Promise.all([load(), loadSummary()]); }
    catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Payment could not be recorded.'); } finally { setSaving(false); }
  }

  return <div className="ui-page"><div className="ui-shell">
    <AdminPageHeader title="Payments" description="Track incoming payments, monitor outstanding balances and keep every client transaction organized." breadcrumb={{ label: 'Dashboard', href: '/admin' }} primaryAction={<Button type="button" onClick={openForm}><Plus className="mr-2 h-4 w-4" />Record payment</Button>} />
    <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Metric icon={<Wallet className="h-4 w-4" />} label="Received this month" values={summary ? currencies.map((currency) => money(summary?.receivedThisMonth?.[currency] ?? 0, currency)) : ["—"]} />
      <Metric icon={<CreditCard className="h-4 w-4" />} label="Outstanding balance" values={summary ? currencies.map((currency) => money(summary?.outstandingByCurrency?.[currency] ?? 0, currency)) : ["—"]} />
      <Metric icon={<CalendarDays className="h-4 w-4" />} label="Awaiting payment" values={summary ? [`${summary.awaitingPayment} invoice${summary.awaitingPayment === 1 ? '' : 's'}`] : ['—']} />
      <Metric icon={<CheckCircle2 className="h-4 w-4" />} label="Payments recorded" values={summary ? [`${summary.paymentsRecorded} this month`] : ["—"]} />
    </div>
    <AdminResourceToolbar
      search={filters.search}
      onSearchChange={(value) => changeFilters({ ...filters, search: value })}
      searchPlaceholder="Search client, invoice or transaction reference"
      filters={[
        {
          id: 'method',
          label: 'Method',
          value: filters.method,
          options: [{ label: 'All methods', value: 'all' }, ...methods.map((m) => ({ label: m.label, value: m.value }))],
          showAllOption: true,
        },
        {
          id: 'status',
          label: 'Status',
          value: filters.status,
          options: [{ label: 'All statuses', value: 'all' }, ...statuses.map((s) => ({ label: s.label, value: s.value }))],
          showAllOption: true,
        },
      ] as AdminFilterConfig[]}
      onFilterChange={(id, value) => changeFilters({ ...filters, [id]: value })}
      onClearAll={() => changeFilters({ search: '', method: '', status: '', from: '', to: '' })}
      secondaryActions={[
        {
          label: '',
          onClick: () => load(),
          variant: 'outline',
          size: 'sm',
          icon: <RefreshCw className="h-3.5 w-3.5" />,
        } as AdminToolbarAction,
      ]}
      resultCount={rows.length}
      filteredCount={rows.length}
      resultLabel="Payments"
      loading={loading}
    />
    <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 lg:flex-row lg:items-center">
      <Label htmlFor="payments-from" className="sr-only">Payments from date</Label>
      <Input id="payments-from" type="date" value={filters.from} onChange={(event) => changeFilters({ ...filters, from: event.target.value })} className="w-auto" />
      <Label htmlFor="payments-to" className="sr-only">Payments to date</Label>
      <Input id="payments-to" type="date" value={filters.to} onChange={(event) => changeFilters({ ...filters, to: event.target.value })} className="w-auto" />
    </div>
    <Card><CardContent className="p-0">{loading ? <div className="grid gap-3 p-6"><Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" /></div> : error ? <div className="p-10 text-center"><p className="font-medium">Payments unavailable</p><p className="mt-1 text-sm text-muted-foreground">{error}</p><Button variant="secondary" className="mt-4" onClick={() => void load()}>Retry</Button></div> : rows.length === 0 ? <div className="p-12 text-center"><Wallet className="mx-auto h-10 w-10 text-muted-foreground" /><h2 className="mt-4 text-lg font-semibold">Start tracking payments</h2><p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">Record payments received through M-Pesa, bank transfer, cash or another channel. The ledger keeps confirmed receipts separate from payments awaiting verification.</p><Button className="mt-5" onClick={openForm}><Plus className="mr-2 h-4 w-4" />Record payment</Button></div>  : <AdminDataTable<Row>
          rows={rows}
          getRowLabel={({ payment }) => payment.reference}
          columns={[
            { id: 'date', header: 'Date', cell: ({ payment }) => new Date(payment.paidAt).toLocaleDateString('en-KE'), accessor: ({ payment }) => payment.paidAt },
            { id: 'client', header: 'Client', cell: ({ client }) => client.company || client.name, accessor: ({ client }) => client.company || client.name },
            { id: 'invoice', header: 'Invoice', cell: ({ invoice }) => invoice ? invoice.invoiceNumber : <span className="text-muted-foreground">Standalone</span> },
            { id: 'method', header: 'Method', cell: ({ payment }) => label(payment.method), accessor: ({ payment }) => payment.method },
            { id: 'reference', header: 'Reference', cell: ({ payment }) => payment.transactionReference || payment.reference, hideOnMobile: true },
            { id: 'amount', header: 'Amount', align: 'right', cell: ({ payment }) => money(payment.amount, payment.currency), accessor: ({ payment }) => payment.amount },
            { id: 'status', header: 'Status', cell: ({ payment }) => <StatusBadge status={payment.status} /> },
          ]}
          pagination={{ ...pagination, onPageChange: setPage }}
          rowActions={[
            { label: 'Verify', hidden: ({ payment }) => payment.status !== 'pending_verification', onSelect: ({ payment }) => void paymentAction(payment.id, 'verify') },
            { label: 'Refund', hidden: ({ payment }) => payment.status !== 'confirmed', onSelect: ({ payment }) => void paymentAction(payment.id, 'refund') },
            { label: 'Reverse', hidden: ({ payment }) => payment.status !== 'confirmed', onSelect: ({ payment }) => void paymentAction(payment.id, 'reverse') },
          ]}
        />}</CardContent></Card>
    {formOpen && (
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] w-full max-w-2xl">
          <DialogHeader>
            <DialogTitle>Record payment</DialogTitle>
            <DialogDescription>Manual tracking only. No transaction is initiated.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="mt-6 grid gap-4 sm:grid-cols-2">
            <Field label="Client" required>
              <Select disabled={lookupPending} value={form.clientId} onValueChange={(value) => updateForm('clientId', value)} required>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select client" />
                </SelectTrigger>
                <SelectContent>
                  {clients.map((client) => (
                    <SelectItem key={client.id} value={client.id}>
                      {client.company ? `${client.company} · ${client.name}` : client.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Amount received" required>
              <Input required min="1" step="1" type="number" value={form.amount} onChange={(event) => updateForm('amount', event.target.value)} placeholder="Amount in minor units" />
            </Field>
            <Field label="Currency" required>
              <Select value={form.currency} onValueChange={(value) => updateForm('currency', value)} required>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Currency" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="KES">KES</SelectItem>
                  {currencies.filter((currency) => currency !== 'KES').map((currency) => (
                    <SelectItem key={currency} value={currency}>{currency}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Payment date" required>
              <Input required type="date" value={form.paidAt} onChange={(event) => updateForm('paidAt', event.target.value)} />
            </Field>
            <Field label="Payment method" required>
              <Select value={form.method} onValueChange={(value) => updateForm('method', value)} required>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Payment method" />
                </SelectTrigger>
                <SelectContent>
                  {methods.map((item) => (
                    <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Status" required>
              <Select value={form.status} onValueChange={(value) => updateForm('status', value)} required>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="confirmed">Received</SelectItem>
                  <SelectItem value="pending_verification">Pending verification</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Related invoice">
              {form.clientId && <Input type="search" aria-label="Search invoices" placeholder="Search by invoice number or title"
                className="mb-2" value={invoiceSearch} onChange={(event) => setInvoiceSearch(event.target.value)} />}
              {form.clientId && invoiceLoading && <p role="status" className="mb-2 text-sm text-muted-foreground">Loading invoices…</p>}
              {form.clientId && invoiceError && <div role="alert" className="mb-2 text-sm text-destructive">
                Invoice search is unavailable. <Button size="sm" type="button" variant="ghost" onClick={() => setLookupRetry((value) => value + 1)}>Retry</Button>
              </div>}
              <Select value={form.invoiceId || 'standalone'} onValueChange={(value) => updateForm('invoiceId', value === 'standalone' ? '' : value)} disabled={!form.clientId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Standalone payment" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="standalone">Standalone payment</SelectItem>
                  {selectedInvoice && !clientInvoices.some(({ id }) => id === selectedInvoice.id) && (
                    <SelectItem value={selectedInvoice.id}>{selectedInvoice.invoiceNumber} · {money(selectedInvoice.total, selectedInvoice.currency)}</SelectItem>
                  )}
                  {clientInvoices.map((invoice) => (
                    <SelectItem key={invoice.id} value={invoice.id}>
                      {invoice.invoiceNumber} · {money(invoice.total, invoice.currency)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedInvoice && <span className="mt-1 block text-xs text-muted-foreground">Invoice total {money(selectedInvoice.total, selectedInvoice.currency)}. Confirmed balance is validated on the server.</span>}
            </Field>
            <Field label="Related project">
              <Select value={form.projectId || 'none'} onValueChange={(value) => updateForm('projectId', value === 'none' ? '' : value)} disabled={!form.clientId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="No project" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No project</SelectItem>
                  {projects.filter((project) => !project.clientId || project.clientId === form.clientId).map((project) => (
                    <SelectItem key={project.id} value={project.id}>{project.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Transaction reference">
              <Input value={form.transactionReference} onChange={(event) => updateForm('transactionReference', event.target.value)} placeholder="M-Pesa code or bank reference" />
            </Field>
            <Field label="Notes">
              <Input value={form.notes} onChange={(event) => updateForm('notes', event.target.value)} placeholder="Optional context" />
            </Field>
            {lookupError && <div role="alert" className="text-sm text-destructive sm:col-span-2">
              Client and project options are unavailable. <Button size="sm" type="button" variant="ghost" onClick={() => setLookupRetry((value) => value + 1)}>Retry</Button>
            </div>}
      {formError && <p className="sm:col-span-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{formError}</p>}
            <DialogFooter className="flex justify-end gap-2 sm:col-span-2">
              <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{saving ? 'Saving…' : 'Save payment'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    )}
  </div></div>;
}
function Field({ label: fieldLabel, required, children }: { label: string; required?: boolean; children: React.ReactNode }) { return <label className="grid gap-1.5 text-sm"><span className="font-medium">{fieldLabel}{required && <span className="text-destructive"> *</span>}</span>{children}</label>; }
function Metric({ icon, label: metricLabel, values }: { icon: React.ReactNode; label: string; values: string[] }) { return <Card><CardContent className="p-5"><div className="flex items-center gap-2 text-muted-foreground"><span className="rounded-lg bg-muted p-2">{icon}</span><span className="text-xs font-medium uppercase tracking-wider">{metricLabel}</span></div><div className="mt-4 space-y-1">{values.map((value) => <p key={value} className="text-xl font-semibold tabular-nums">{value}</p>)}</div></CardContent></Card>; }

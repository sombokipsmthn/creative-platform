'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Input, Textarea } from '@/components/ui/input';
import { BUILT_IN_SERVICE_OPTIONS } from '@/lib/production-service-options';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, ArrowRight, Check, FileText, CircleNotch as Loader2, Plus, Printer, ArrowsClockwise as RefreshCw, FloppyDisk as Save, Trash as Trash2, X } from "@phosphor-icons/react";
import { useTrackRecentAccess } from '@/hooks/useTrackRecentAccess';

type Client = {
  id: string;
  name?: string | null;
  company?: string | null;
  email?: string | null;
  phone?: string | null;
};

type QuoteItem = {
  id: string;
  category?: string | null;
  description?: string | null;
  quantity?: number | string | null;
  unit?: string | null;
  rate?: number | string | null;
  amount?: number | string | null;
  notes?: string | null;
};

type Quote = {
  id: string;
  creatorId?: string | null;
  clientId?: string | null;
  quoteNumber?: string | null;
  title: string;
  projectName?: string | null;
  status: string;
  subtotal: number | string;
  discountType?: string | null;
  discountValue?: number | string | null;
  discountAmount?: number | string | null;
  tax: number | string;
  total: number | string;
  currency: string;
  paymentTerms?: string | null;
  validUntil?: string | null;
  productionDays?: number | string | null;
  location?: string | null;
  clientContact?: string | null;
  depositPercentage?: number | string | null;
  notes?: string | null;
  invoiceId?: string | null;
  createdAt?: string;
  updatedAt?: string;
  client?: Client | null;
  items?: QuoteItem[];
};

type CatalogOption = {
  id: string;
  name: string;
  category: string;
  subcategory?: string | null;
  brand?: string | null;
  specs?: string | null;
  unit: string;
  rate: number;
  source: 'equipment' | 'service';
};

type ApiObject = Record<string, unknown>;

type InvoiceConflict = {
  existingInvoiceId: string;
  existingInvoiceNumber?: string | null;
};

const PRIMARY = 'hsl(var(--primary))';

const categoryOptions = [
  'Equipment',
  'Camera',
  'Lighting',
  'Audio',
  'Grip',
  'Production',
  'Crew',
  'Transport',
  'Studio',
  'Editing',
  'Post Production',
  'Other',
];

const statusOptions = [
  { value: 'draft', label: 'Draft' },
  { value: 'sent', label: 'Sent' },
  { value: 'accepted', label: 'Accepted' },
];

const currencyOptions = [
  { value: 'KES', label: 'KES — Kenya' },
  { value: 'USD', label: 'USD — United States' },
  { value: 'EUR', label: 'EUR — Euro' },
  { value: 'GBP', label: 'GBP — British Pound' },
];

function isObject(value: unknown): value is ApiObject {
  return typeof value === 'object' && value !== null;
}

function apiError(value: unknown) {
  return isObject(value) && typeof value.error === 'string'
    ? value.error
    : null;
}

function stringValue(value: unknown, key: string) {
  return isObject(value) && typeof value[key] === 'string'
    ? value[key]
    : null;
}

function numberValue(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function formatAmount(
  value: number | string | null | undefined,
  currency: string
) {
  return `${currency} ${numberValue(value).toLocaleString('en-KE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function calculateItemAmount(item: QuoteItem) {
  return numberValue(item.quantity || 1) * numberValue(item.rate);
}

function formatDate(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-KE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function toDateInputValue(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
}

function formatStatus(value?: string | null) {
  return (value || 'draft')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getStatusClass(value?: string | null) {
  switch ((value || '').toLowerCase()) {
    case 'accepted':
      return 'border-[var(--color-success)]/30 bg-[var(--color-success)]/10 text-[var(--color-success)]';
    case 'sent':
      return 'border-[var(--color-info)]/30 bg-[var(--color-info)]/10 text-[var(--color-info)]';
    case 'invoiced':
      return 'border-primary bg-primary/10 text-primary';
    default:
      return 'border-[var(--color-warning)]/30 bg-[var(--color-warning)]/10 text-[var(--color-warning)]';
  }
}

function normalize(value?: string | null) {
  return (value || '').trim().toLowerCase().replace(/[_-]+/g, ' ');
}

function displayServiceCategory(value?: string | null) {
  const category = normalize(value);
  if (['professional', 'crew', 'professional fees'].includes(category)) return 'Crew';
  if (['camera', 'cameras'].includes(category)) return 'Camera';
  if (['audio', 'audio wireless'].includes(category)) return 'Audio';
  if (category === 'lighting') return 'Lighting';
  if (['grip', 'motion', 'grip motion'].includes(category)) return 'Grip';
  if (['logistics', 'travel', 'travel logistics', 'transport'].includes(category)) return 'Transport';
  if (['postproduction', 'post production', 'editing'].includes(category)) return 'Post Production';
  return value?.trim() || 'Other';
}

function categoryMatches(option: CatalogOption, selectedCategory: string) {
  if (selectedCategory === 'Equipment') return option.source === 'equipment';

  const wanted = normalize(selectedCategory);
  const values = [
    normalize(option.category),
    normalize(option.subcategory),
    normalize(option.name),
    normalize(option.source === 'service' ? displayServiceCategory(option.category) : ''),
  ];

  if (wanted === 'post production') {
    return values.some((value) => ['post production', 'postproduction', 'editing'].includes(value));
  }

  if (wanted === 'editing') {
    return values.some((value) => ['editing', 'post production', 'postproduction'].includes(value));
  }

  if (wanted === 'crew') {
    return values.some((value) => ['crew', 'professional', 'professional fees'].includes(value));
  }

  if (wanted === 'transport') {
    return values.some((value) => ['transport', 'logistics', 'travel', 'travel logistics'].includes(value));
  }

  return values.includes(wanted);
}

function equipmentFromApi(value: unknown): CatalogOption | null {
  if (!isObject(value) || typeof value.id !== 'string' || typeof value.name !== 'string') {
    return null;
  }

  return {
    id: value.id,
    name: value.name,
    category: typeof value.category === 'string' ? value.category : 'Other',
    subcategory: typeof value.subcategory === 'string' ? value.subcategory : null,
    brand: typeof value.brand === 'string' ? value.brand : null,
    specs: typeof value.specs === 'string' ? value.specs : null,
    unit: 'day',
    rate: Math.max(0, numberValue(value.dailyRate)),
    source: 'equipment',
  };
}

function serviceFromApi(value: unknown): CatalogOption | null {
  if (!isObject(value) || typeof value.id !== 'string' || typeof value.name !== 'string') {
    return null;
  }

  return {
    id: `service-${value.id}`,
    name: value.name,
    category: typeof value.category === 'string' ? value.category : 'Other',
    subcategory: typeof value.description === 'string' ? value.description : null,
    unit: 'day',
    rate: Math.max(0, numberValue(value.defaultRate)),
    source: 'service',
  };
}

export default function QuoteDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const quoteId = params?.id;

  const [quote, setQuote] = useState<Quote | null>(null);
  const [catalog, setCatalog] = useState<CatalogOption[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [openItemId, setOpenItemId] = useState<string | null>(null);
  const [equipmentSearch, setEquipmentSearch] = useState('');
  const [invoiceConflict, setInvoiceConflict] = useState<InvoiceConflict | null>(null);

  // Track recent access
  useTrackRecentAccess("quotes", quoteId || "");

  useEffect(() => {
    if (!quoteId) return;
    let cancelled = false;

    async function loadQuote() {
      try {
        setLoading(true);
        setError('');
        const response = await fetch(`/api/quotes/${quoteId}`, { cache: 'no-store' });
        const data: unknown = await response.json().catch(() => null);
        if (!response.ok) throw new Error(apiError(data) || 'Failed to load quote.');
        if (!isObject(data)) throw new Error('Invalid quote response.');
        if (!cancelled) setQuote(data as Quote);
      } catch (err) {
        console.error('Failed to load quote:', err);
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load quote.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadQuote();
    return () => {
      cancelled = true;
    };
  }, [quoteId]);

  useEffect(() => {
    let cancelled = false;

    async function loadCatalog() {
      try {
        setCatalogLoading(true);
        const [equipmentResponse, servicesResponse] = await Promise.all([
          fetch('/api/equipment', { cache: 'no-store' }),
          fetch('/api/services/search', { cache: 'no-store' }),
        ]);

        const equipmentData: unknown = await equipmentResponse.json().catch(() => null);
        const servicesData: unknown = await servicesResponse.json().catch(() => null);

        const equipmentRows = Array.isArray(equipmentData)
          ? equipmentData
          : isObject(equipmentData) && Array.isArray(equipmentData.equipment)
            ? equipmentData.equipment
            : [];

        const serviceRows =
          isObject(servicesData) && Array.isArray(servicesData.services)
            ? servicesData.services
            : [];

        const nextCatalog = [
          ...equipmentRows.map(equipmentFromApi).filter((item): item is CatalogOption => item !== null),
          ...serviceRows.map(serviceFromApi).filter((item): item is CatalogOption => item !== null),
          ...BUILT_IN_SERVICE_OPTIONS.map((service, index): CatalogOption => ({
            id: `suggested-${service.category.toLowerCase().replace(/\s+/g, '-')}-${index}`,
            name: service.label,
            category: service.category,
            subcategory: service.category,
            unit: service.unit,
            rate: 0,
            source: 'service',
          })),
        ];

        if (!cancelled) setCatalog(nextCatalog);
      } catch (err) {
        console.error('Failed to load quote catalog:', err);
      } finally {
        if (!cancelled) setCatalogLoading(false);
      }
    }

    void loadCatalog();
    return () => {
      cancelled = true;
    };
  }, []);

  function updateQuoteField(field: keyof Quote, value: unknown) {
    setQuote((current) => (current ? { ...current, [field]: value } : current));
  }

  function updateItem(itemId: string, field: keyof QuoteItem, value: unknown) {
    setQuote((current) => {
      if (!current) return current;

      return {
        ...current,
        items: (current.items || []).map((item) => {
          if (item.id !== itemId) return item;

          const updated: QuoteItem = { ...item, [field]: value };

          if (field === 'quantity' || field === 'rate') {
            updated.amount = calculateItemAmount(updated);
          }

          if (field === 'amount') {
            updated.amount = Math.max(0, numberValue(value));
            const quantity = Math.max(1, numberValue(updated.quantity) || 1);
            updated.rate = updated.amount / quantity;
          }

          return updated;
        }),
      };
    });
  }

  function changeCategory(itemId: string, category: string) {
    setQuote((current) => {
      if (!current) return current;

      return {
        ...current,
        items: (current.items || []).map((item) =>
          item.id === itemId
            ? {
                ...item,
                category,
                description: '',
                rate: 0,
                amount: 0,
                unit: category === 'Post Production' || category === 'Editing' ? 'project' : 'day',
              }
            : item
        ),
      };
    });

    setOpenItemId(itemId);
    setEquipmentSearch('');
  }

  function selectCatalogItem(itemId: string, option: CatalogOption) {
    setQuote((current) => {
      if (!current) return current;

      return {
        ...current,
        items: (current.items || []).map((item) => {
          if (item.id !== itemId) return item;

          const quantity = Math.max(1, numberValue(item.quantity) || 1);

          return {
            ...item,
            description: option.name,
            unit: option.unit,
            rate: option.rate,
            amount: option.rate * quantity,
          };
        }),
      };
    });

    setOpenItemId(null);
    setEquipmentSearch('');
  }

  function addItem() {
    setQuote((current) =>
      current
        ? {
            ...current,
            items: [
              ...(current.items || []),
              {
                id: `new-${Date.now()}`,
                category: 'Equipment',
                description: '',
                quantity: 1,
                unit: 'day',
                rate: 0,
                amount: 0,
                notes: null,
              },
            ],
          }
        : current
    );
  }

  function addCustomItem() {
    const id = `new-${Date.now()}`;
    setQuote((current) => current ? {
      ...current,
      items: [...(current.items || []), {
        id,
        category: 'Other',
        description: '',
        quantity: 1,
        unit: 'project',
        rate: 0,
        amount: 0,
        notes: '',
      }],
    } : current);
    setOpenItemId(id);
    setEquipmentSearch('');
  }

  function removeItem(itemId: string) {
    setQuote((current) =>
      current
        ? {
            ...current,
            items: (current.items || []).filter((item) => item.id !== itemId),
          }
        : current
    );
  }

  const filteredCatalog = useMemo(() => {
    if (!quote || !openItemId) return [];

    const activeItem = (quote.items || []).find((item) => item.id === openItemId);
    if (!activeItem) return [];

    const query = equipmentSearch.trim().toLowerCase();

    return catalog
      .filter((option) => categoryMatches(option, activeItem.category || 'Equipment'))
      .filter((option) => {
        if (!query) return true;
        return [
          option.name,
          option.category,
          option.subcategory,
          option.brand,
          option.specs,
          option.source === 'service' ? displayServiceCategory(option.category) : '',
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(query));
      })
      .slice(0, 100);
  }, [catalog, equipmentSearch, openItemId, quote]);

  const totals = useMemo(() => {
    if (!quote) return { subtotal: 0, discount: 0, tax: 0, total: 0 };

    const subtotal = (quote.items || []).reduce(
      (sum, item) => sum + calculateItemAmount(item),
      0
    );

    const discountType = quote.discountType || 'none';
    const discountValue = numberValue(quote.discountValue);

    let discount = 0;
    if (discountType === 'percentage') discount = subtotal * (discountValue / 100);
    if (discountType === 'fixed') discount = discountValue;
    discount = Math.min(subtotal, Math.max(0, discount));

    const tax = Math.max(0, numberValue(quote.tax));

    return {
      subtotal,
      discount,
      tax,
      total: subtotal - discount + tax,
    };
  }, [quote]);

  async function saveQuote() {
    if (!quote) return;

    try {
      setSaving(true);
      setError('');
      setSuccess('');

      const payload = {
        title: quote.title,
        projectName: quote.projectName || null,
        quoteNumber: quote.quoteNumber || null,
        currency: quote.currency || 'KES',
        paymentTerms: quote.paymentTerms || null,
        validUntil: quote.validUntil || null,
        productionDays: Math.max(1, numberValue(quote.productionDays) || 1),
        location: quote.location || null,
        clientContact: quote.clientContact || null,
        depositPercentage: Math.min(100, Math.max(0, numberValue(quote.depositPercentage))),
        notes: quote.notes || null,
        discountType: quote.discountType || 'none',
        discountValue: Math.max(0, numberValue(quote.discountValue)),
        tax: Math.max(0, numberValue(quote.tax)),
        clientId: quote.clientId || null,
        items: (quote.items || []).map((item) => ({
          id: item.id.startsWith('new-') ? undefined : item.id,
          category: item.category || 'Other',
          description: item.description || '',
          quantity: Math.max(1, numberValue(item.quantity) || 1),
          unit: item.unit || 'unit',
          rate: Math.max(0, numberValue(item.rate)),
          amount: calculateItemAmount(item),
          notes: item.notes || null,
        })),
      };

      const response = await fetch(`/api/quotes/${quote.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(apiError(data) || 'Failed to save quote.');

      if (isObject(data)) setQuote(data as Quote);
      setSuccess('Quote saved successfully.');
    } catch (err) {
      console.error('Failed to save quote:', err);
      setError(err instanceof Error ? err.message : 'Unable to save quote.');
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(nextStatus: string) {
    if (!quote) return;

    try {
      setActionLoading(`status-${nextStatus}`);
      setError('');
      setSuccess('');

      const response = await fetch(`/api/quotes/${quote.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });

      const data: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(apiError(data) || 'Failed to update quote status.');

      if (isObject(data)) setQuote(data as Quote);
      setSuccess(`Quote marked as ${formatStatus(nextStatus)}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update quote status.');
    } finally {
      setActionLoading('');
    }
  }

  async function createInvoice(action?: 'update' | 'new') {
    if (!quote) return;

    try {
      setActionLoading('invoice');
      setError('');
      setInvoiceConflict(null);

      const url = action
        ? `/api/quotes/${quote.id}/invoice?action=${action}`
        : `/api/quotes/${quote.id}/invoice`;

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        if (
          response.status === 409 &&
          isObject(data) &&
          data.conflict === true &&
          typeof data.existingInvoiceId === 'string'
        ) {
          setInvoiceConflict({
            existingInvoiceId: data.existingInvoiceId,
            existingInvoiceNumber: stringValue(data, 'existingInvoiceNumber'),
          });
          return;
        }

        throw new Error(apiError(data) || 'Failed to generate invoice.');
      }

      let invoiceId: string | null = null;
      if (isObject(data) && typeof data.id === 'string') invoiceId = data.id;
      if (
        !invoiceId &&
        isObject(data) &&
        isObject(data.invoice) &&
        typeof data.invoice.id === 'string'
      ) {
        invoiceId = data.invoice.id;
      }

      if (!invoiceId) throw new Error('Invoice was created but no invoice ID was returned.');
      router.push(`/admin/invoices/${invoiceId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate invoice.');
    } finally {
      setActionLoading('');
    }
  }

  function printQuote() {
    window.print();
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-muted/40 px-4 py-8">
        <div className="mx-auto max-w-6xl rounded-2xl border border-border bg-white px-6 py-24 text-center shadow-sm">
          <Loader2 className="mx-auto h-7 w-7 animate-spin" style={{ color: PRIMARY }} />
          <p className="mt-4 text-[10px] font-sans uppercase tracking-[0.22em] text-muted-foreground/70">Loading quote</p>
        </div>
      </main>
    );
  }

  if (!quote) {
    return (
      <main className="min-h-screen bg-muted/40 px-4 py-8">
        <div className="mx-auto max-w-6xl rounded-2xl border border-border bg-white px-6 py-24 text-center shadow-sm">
          <FileText className="mx-auto h-8 w-8 text-muted-foreground/50" />
          <h1 className="mt-5 text-lg font-medium text-foreground">Quote not found</h1>
          <p className="mt-2 text-sm text-muted-foreground/70">{error || 'This quote could not be loaded.'}</p>
          <Link href="/admin/quotes" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-sans uppercase tracking-widest text-white">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to quotes
          </Link>
        </div>
      </main>
    );
  }

  return (
    <>
      <main className="min-h-screen bg-muted/40 px-4 py-8 sm:px-6 lg:px-8 print:bg-white print:p-0">
        <div className="mx-auto max-w-7xl space-y-6 print:max-w-none print:space-y-0">
          <header className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between print:hidden">
            <div>
              <Link href="/admin/quotes" className="mb-4 inline-flex items-center gap-2 text-[10px] font-sans uppercase tracking-widest text-muted-foreground/70 hover:text-foreground">
                <ArrowLeft className="h-3 w-3" /> Quotes
              </Link>
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-[10px] font-sans uppercase tracking-[0.25em]" style={{ color: PRIMARY }}>Quote</p>
                <span className={`inline-flex rounded-full border px-3 py-1 text-[9px] font-sans uppercase tracking-widest ${getStatusClass(quote.status)}`}>
                  {formatStatus(quote.status)}
                </span>
              </div>
              <h1 className="mt-2 text-3xl font-light tracking-tight text-foreground sm:text-4xl">{quote.title || 'Untitled quote'}</h1>
              <p className="mt-2 text-sm text-muted-foreground">{quote.quoteNumber || `Quote ${quote.id.slice(0, 8).toUpperCase()}`}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={printQuote} className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-4 py-2.5 text-xs font-sans uppercase tracking-widest text-muted-foreground shadow-sm">
                <Printer className="h-3.5 w-3.5" /> Print
              </button>
              <button type="button" onClick={saveQuote} disabled={saving} className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-4 py-2.5 text-xs font-sans uppercase tracking-widest text-secondary-foreground shadow-sm disabled:opacity-50">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save
              </button>
              {quote.status === 'accepted' && (
                <button type="button" onClick={() => void createInvoice()} disabled={actionLoading === 'invoice'} className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-sans uppercase tracking-widest text-white shadow-sm disabled:opacity-50" style={{ backgroundColor: PRIMARY }}>
                  {actionLoading === 'invoice' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />} Generate Invoice
                </button>
              )}
            </div>
          </header>

          {(error || success) && (
            <div className="print:hidden">
              {error && <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}
              {success && !error && <div className="rounded-xl border border-[var(--color-success)]/30 bg-[var(--color-success)]/10 px-4 py-3 text-sm text-[var(--color-success)]"><div className="flex items-center gap-2"><Check className="h-4 w-4" />{success}</div></div>}
            </div>
          )}

          {invoiceConflict && (
            <section className="rounded-2xl border border-[var(--color-warning)]/30 bg-[var(--color-warning)]/10 p-5 print:hidden">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium text-[var(--color-warning)]">An invoice already exists</p>
                  <p className="mt-1 text-xs text-[var(--color-warning)]">{invoiceConflict.existingInvoiceNumber || 'An invoice has already been generated for this quote.'}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/admin/invoices/${invoiceConflict.existingInvoiceId}`} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-sans uppercase tracking-widest text-white">View Invoice <ArrowRight className="h-3.5 w-3.5" /></Link>
                  <button type="button" onClick={() => void createInvoice('update')} disabled={actionLoading === 'invoice'} className="rounded-xl border border-[var(--color-warning)]/40 bg-white px-4 py-2.5 text-xs font-sans uppercase tracking-widest text-[var(--color-warning)]">Update Existing</button>
                  <button type="button" onClick={() => void createInvoice('new')} disabled={actionLoading === 'invoice'} className="rounded-xl border border-[var(--color-warning)]/40 bg-white px-4 py-2.5 text-xs font-sans uppercase tracking-widest text-[var(--color-warning)]">Create New</button>
                  <button type="button" onClick={() => setInvoiceConflict(null)} className="rounded-xl px-3 py-2 text-muted-foreground" aria-label="Close"><X className="h-4 w-4" /></button>
                </div>
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-border bg-white shadow-sm print:rounded-none print:border-0 print:shadow-none">
            <div className="border-b border-border p-6 sm:p-8 print:px-12 print:py-10">
              <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-[10px] font-sans uppercase tracking-[0.25em]" style={{ color: PRIMARY }}>QUOTE</p>
                  <h2 className="mt-2 text-3xl font-light tracking-tight text-foreground">{quote.title || 'Untitled quote'}</h2>
                  {quote.projectName && <p className="mt-2 text-sm text-muted-foreground">{quote.projectName}</p>}
                </div>
                <div className="text-left sm:text-right">
                  <p className="font-sans text-sm font-medium text-foreground">{quote.quoteNumber || `Q-${quote.id.slice(0, 8).toUpperCase()}`}</p>
                  <p className="mt-2 text-xs text-muted-foreground/70">Issued {formatDate(quote.createdAt)}</p>
                  {quote.validUntil && <p className="mt-1 text-xs text-muted-foreground/70">Valid until {formatDate(quote.validUntil)}</p>}
                </div>
              </div>
            </div>

            <div className="grid gap-6 border-b border-border p-6 sm:grid-cols-2 lg:grid-cols-4 sm:p-8 print:px-12 print:py-8">
              <div><p className="text-[9px] font-sans uppercase tracking-[0.2em] text-muted-foreground/70">Client</p><p className="mt-2 text-sm font-medium text-foreground">{quote.client?.company || quote.client?.name || 'No client'}</p>{quote.client?.company && quote.client?.name && <p className="mt-1 text-xs text-muted-foreground">{quote.client.name}</p>}</div>
              <div><p className="text-[9px] font-sans uppercase tracking-[0.2em] text-muted-foreground/70">Contact</p><p className="mt-2 text-sm text-secondary-foreground">{quote.clientContact || quote.client?.email || '—'}</p>{quote.client?.phone && <p className="mt-1 text-xs text-muted-foreground/70">{quote.client.phone}</p>}</div>
              <div><p className="text-[9px] font-sans uppercase tracking-[0.2em] text-muted-foreground/70">Location</p><p className="mt-2 text-sm text-secondary-foreground">{quote.location || '—'}</p></div>
              <div><p className="text-[9px] font-sans uppercase tracking-[0.2em] text-muted-foreground/70">Production</p><p className="mt-2 text-sm text-secondary-foreground">{quote.productionDays ? `${quote.productionDays} day${numberValue(quote.productionDays) === 1 ? '' : 's'}` : '—'}</p></div>
            </div>

            <div className="p-6 sm:p-8 print:px-12 print:py-8">
              <div className="mb-5 flex items-center justify-between">
                <div><p className="text-[10px] font-sans uppercase tracking-[0.25em]" style={{ color: PRIMARY }}>Line Items</p><p className="mt-1 text-xs text-muted-foreground/70">Equipment, crew and production expenses</p></div>
                <button type="button" onClick={addItem} className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-3 py-2 text-[10px] font-sans uppercase tracking-widest text-muted-foreground print:hidden"><Plus className="h-3 w-3" /> Add Item</button>
                <button type="button" onClick={addCustomItem} className="inline-flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-[10px] font-sans uppercase tracking-widest text-primary print:hidden"><Plus className="h-3 w-3" /> Custom Item</button>
              </div>

              <div className="hidden overflow-visible md:block">
                <div className="grid grid-cols-[1.2fr_2.5fr_0.7fr_0.9fr_1.2fr_32px] gap-3 border-b border-border px-3 pb-3">
                  <p className="text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Category</p><p className="text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Description</p><p className="text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Qty</p><p className="text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Unit</p><p className="text-right text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Amount</p><span />
                </div>

                <div className="divide-y divide-border/60">
                  {(quote.items || []).map((item) => (
                    <div key={item.id} className="grid grid-cols-[1.2fr_2.5fr_0.7fr_0.9fr_1.2fr_32px] items-center gap-3 py-4">
                      <Select value={item.category || 'Other'} onValueChange={(value) => changeCategory(item.id, value)}>
                        <SelectTrigger className="w-full text-xs print:border-0 print:bg-transparent"><SelectValue /></SelectTrigger>
                        <SelectContent>{categoryOptions.map((category) => <SelectItem key={category} value={category}>{category}</SelectItem>)}</SelectContent>
                      </Select>

                      <div className="relative">
                        <Input value={openItemId === item.id ? equipmentSearch : item.description || ''} onChange={(event) => { setEquipmentSearch(event.target.value); updateItem(item.id, 'description', event.target.value); }} onFocus={() => { setOpenItemId(item.id); setEquipmentSearch(''); }} placeholder="Search equipment or enter a description..." className="w-full rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary print:border-0 print:bg-transparent" />
                        <Input value={item.notes || ''} onChange={(event) => updateItem(item.id, 'notes', event.target.value)} placeholder="Dimensions, specifications or notes (optional)" className="mt-2 w-full rounded-lg border border-border bg-white px-3 py-2 text-xs text-muted-foreground outline-none focus:border-primary print:hidden" />

                        {openItemId === item.id && (
                          <div className="absolute left-0 top-full z-50 mt-2 w-full min-w-[360px] rounded-xl border border-border bg-white p-2 shadow-xl print:hidden">
                            
                            {equipmentSearch.trim() && (
                              <button
                                type="button"
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => {
                                  const description = equipmentSearch.trim();
                                  updateItem(item.id, 'description', description);
                                  setOpenItemId(null);
                                  setEquipmentSearch('');
                                }}
                                className="mb-2 flex w-full items-center justify-between gap-3 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2.5 text-left hover:bg-primary/10"
                              >
                                <span className="min-w-0">
                                  <span className="block text-xs font-medium text-foreground/90">Use custom description</span>
                                  <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">{equipmentSearch.trim()}</span>
                                </span>
                                <span className="shrink-0 text-[10px] uppercase tracking-widest text-primary">Custom</span>
                              </button>
                            )}
                            <div className="max-h-60 overflow-y-auto">
                              {catalogLoading && <div className="flex items-center justify-center gap-2 px-3 py-5 text-xs text-muted-foreground/70"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading catalog</div>}
                              {!catalogLoading && filteredCatalog.length === 0 && <div className="px-3 py-5 text-center text-xs text-muted-foreground/70">No {item.category || ''} items found.</div>}
                              {!catalogLoading && filteredCatalog.map((option) => (
                                <button key={option.id} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => selectCatalogItem(item.id, option)} className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left hover:bg-muted/50">
                                  <div className="min-w-0"><p className="truncate text-xs font-medium text-foreground/90">{option.name}</p><p className="mt-0.5 text-[10px] text-muted-foreground/70">{option.source === 'service' ? displayServiceCategory(option.category) : option.category}{option.subcategory ? ` · ${option.subcategory}` : ''}{option.brand ? ` · ${option.brand}` : ''}</p></div>
                                  <p className="ml-3 shrink-0 font-sans text-xs text-muted-foreground">{formatAmount(option.rate, quote.currency)}</p>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      <Input type="number" min="1" value={item.quantity ?? 1} onChange={(event) => updateItem(item.id, 'quantity', Math.max(1, numberValue(event.target.value) || 1))} className="w-full rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary print:border-0 print:bg-transparent" />
                      <Input value={item.unit || 'unit'} onChange={(event) => updateItem(item.id, 'unit', event.target.value)} className="w-full rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary print:border-0 print:bg-transparent" />

                      <div className="relative">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-sans text-xs text-muted-foreground/70">{quote.currency}</span>
                        <Input type="number" min="0" value={Math.round(numberValue(item.amount))} onChange={(event) => updateItem(item.id, 'amount', event.target.value)} className="w-full rounded-lg border border-border bg-muted/40 py-2.5 pl-12 pr-3 text-right font-sans text-sm font-medium text-foreground outline-none focus:border-primary print:border-0 print:bg-transparent" />
                      </div>

                      <button type="button" onClick={() => removeItem(item.id)} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground/70 hover:bg-muted hover:text-foreground print:hidden" aria-label="Remove item"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-4 md:hidden print:hidden">
                {(quote.items || []).map((item) => (
                  <div key={item.id} className="rounded-xl border border-border bg-muted/40 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <label className="mb-2 block text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Category</label>
                        <Select value={item.category || 'Other'} onValueChange={(value) => changeCategory(item.id, value)}>
                          <SelectTrigger className="w-full text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>{categoryOptions.map((category) => <SelectItem key={category} value={category}>{category}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <button type="button" onClick={() => removeItem(item.id)} className="mt-6 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground/70 hover:bg-muted hover:text-foreground"><Trash2 className="h-4 w-4" /></button>
                    </div>

                    <div className="relative mt-4">
                      <label className="mb-2 block text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Description</label>
                      <Input value={openItemId === item.id ? equipmentSearch : item.description || ''} onChange={(event) => { setEquipmentSearch(event.target.value); updateItem(item.id, 'description', event.target.value); }} onFocus={() => { setOpenItemId(item.id); setEquipmentSearch(''); }} placeholder="Search equipment or enter a description..." className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-primary" />
                      <Input value={item.notes || ''} onChange={(event) => updateItem(item.id, 'notes', event.target.value)} placeholder="Dimensions, specifications or notes (optional)" className="mt-2 w-full rounded-lg border border-border bg-white px-3 py-2 text-xs outline-none focus:border-primary" />
                      {openItemId === item.id && (
                        <div className="absolute left-0 top-full z-50 mt-2 w-full rounded-xl border border-border bg-white p-2 shadow-xl">
                          
                          {equipmentSearch.trim() && (
                            <button
                              type="button"
                              onMouseDown={(event) => event.preventDefault()}
                              onClick={() => {
                                const description = equipmentSearch.trim();
                                updateItem(item.id, 'description', description);
                                updateItem(item.id, 'rate', 0);
                                updateItem(item.id, 'amount', 0);
                                setOpenItemId(null);
                                setEquipmentSearch('');
                              }}
                              className="mb-2 flex w-full items-center justify-between gap-3 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2.5 text-left"
                            >
                              <span className="min-w-0"><span className="block text-xs font-medium text-foreground/90">Use custom description</span><span className="block truncate text-[10px] text-muted-foreground">{equipmentSearch.trim()}</span></span>
                              <span className="shrink-0 text-[10px] uppercase tracking-widest text-primary">Custom</span>
                            </button>
                          )}
                          <div className="max-h-52 overflow-y-auto">
                            {filteredCatalog.map((option) => <button key={option.id} type="button" onClick={() => selectCatalogItem(item.id, option)} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-muted/50"><div><p className="text-xs font-medium text-foreground/90">{option.name}</p><p className="text-[10px] text-muted-foreground/70">{option.source === 'service' ? displayServiceCategory(option.category) : option.category}</p></div><span className="font-sans text-xs text-muted-foreground">{formatAmount(option.rate, quote.currency)}</span></button>)}
                            {!catalogLoading && filteredCatalog.length === 0 && <div className="px-3 py-4 text-center text-xs text-muted-foreground/70">No {item.category || ''} items found.</div>}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-3">
                      <div><label className="mb-2 block text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Qty</label><Input type="number" min="1" value={item.quantity ?? 1} onChange={(event) => updateItem(item.id, 'quantity', Math.max(1, numberValue(event.target.value) || 1))} className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none" /></div>
                      <div><label className="mb-2 block text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Unit</label><Input value={item.unit || 'unit'} onChange={(event) => updateItem(item.id, 'unit', event.target.value)} className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none" /></div>
                      <div><label className="mb-2 block text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Amount</label><Input type="number" min="0" value={Math.round(numberValue(item.amount))} onChange={(event) => updateItem(item.id, 'amount', event.target.value)} className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none" /></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-border p-6 sm:p-8 print:px-12 print:py-8">
              <div className="ml-auto w-full max-w-md space-y-3">
                <div className="flex items-center justify-between gap-4"><span className="text-xs text-muted-foreground">Subtotal</span><span className="font-sans text-sm text-secondary-foreground">{formatAmount(totals.subtotal, quote.currency)}</span></div>
                {quote.discountType && quote.discountType !== 'none' && <div className="flex items-center justify-between gap-4"><span className="text-xs text-muted-foreground">Discount</span><span className="font-sans text-sm text-destructive">-{formatAmount(totals.discount, quote.currency)}</span></div>}
                <div className="flex items-center justify-between gap-4"><span className="text-xs text-muted-foreground">Tax</span><span className="font-sans text-sm text-secondary-foreground">{formatAmount(totals.tax, quote.currency)}</span></div>
                <div className="flex items-center justify-between gap-4 border-t border-border pt-4"><span className="text-sm font-medium text-foreground">Total</span><span className="font-sans text-xl font-medium text-foreground">{formatAmount(totals.total, quote.currency)}</span></div>
              </div>
            </div>

            <div className="grid gap-6 border-t border-border p-6 sm:grid-cols-2 sm:p-8 print:px-12 print:py-8">
              <div><p className="text-[9px] font-sans uppercase tracking-[0.2em] text-muted-foreground/70">Payment Terms</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{quote.paymentTerms || '—'}</p></div>
              <div><p className="text-[9px] font-sans uppercase tracking-[0.2em] text-muted-foreground/70">Notes</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{quote.notes || '—'}</p></div>
            </div>
          </section>

          <section className="grid gap-6 lg:grid-cols-2 print:hidden">
            <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
              <div className="mb-6"><p className="text-[10px] font-sans uppercase tracking-[0.25em]" style={{ color: PRIMARY }}>Quote Details</p><p className="mt-1 text-xs text-muted-foreground/70">Edit the quote information</p></div>
              <div className="space-y-5">
                <div><label className="mb-2 block text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Title</label><Input value={quote.title || ''} onChange={(event) => updateQuoteField('title', event.target.value)} className="w-full rounded-xl border border-border bg-muted/40 px-3.5 py-3 text-sm outline-none focus:border-primary" /></div>
                <div><label className="mb-2 block text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Project Name</label><Input value={quote.projectName || ''} onChange={(event) => updateQuoteField('projectName', event.target.value)} className="w-full rounded-xl border border-border bg-muted/40 px-3.5 py-3 text-sm outline-none focus:border-primary" /></div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div><label className="mb-2 block text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Quote Number</label><Input value={quote.quoteNumber || ''} onChange={(event) => updateQuoteField('quoteNumber', event.target.value)} className="w-full rounded-xl border border-border bg-muted/40 px-3.5 py-3 font-sans text-sm outline-none focus:border-primary" /></div>
                  <div><label className="mb-2 block text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Currency</label><Select value={quote.currency || 'KES'} onValueChange={(value) => updateQuoteField('currency', value)}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent>{currencyOptions.map((currency) => <SelectItem key={currency.value} value={currency.value}>{currency.label}</SelectItem>)}</SelectContent></Select></div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div><label className="mb-2 block text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Valid Until</label><Input type="date" value={toDateInputValue(quote.validUntil)} onChange={(event) => updateQuoteField('validUntil', event.target.value)} className="w-full rounded-xl border border-border bg-muted/40 px-3.5 py-3 text-sm outline-none focus:border-primary" /></div>
                  <div><label className="mb-2 block text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Production Days</label><Input type="number" min="1" value={quote.productionDays ?? 1} onChange={(event) => updateQuoteField('productionDays', Math.max(1, numberValue(event.target.value) || 1))} className="w-full rounded-xl border border-border bg-muted/40 px-3.5 py-3 text-sm outline-none focus:border-primary" /></div>
                </div>
                <div><label className="mb-2 block text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Location</label><Input value={quote.location || ''} onChange={(event) => updateQuoteField('location', event.target.value)} className="w-full rounded-xl border border-border bg-muted/40 px-3.5 py-3 text-sm outline-none focus:border-primary" /></div>
                <div><label className="mb-2 block text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Client Contact</label><Input value={quote.clientContact || ''} onChange={(event) => updateQuoteField('clientContact', event.target.value)} className="w-full rounded-xl border border-border bg-muted/40 px-3.5 py-3 text-sm outline-none focus:border-primary" /></div>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
              <div className="mb-6"><p className="text-[10px] font-sans uppercase tracking-[0.25em]" style={{ color: PRIMARY }}>Billing</p><p className="mt-1 text-xs text-muted-foreground/70">Payment and quote settings</p></div>
              <div className="space-y-5">
                <div><label className="mb-2 block text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Payment Terms</label><Textarea rows={4} value={quote.paymentTerms || ''} onChange={(event) => updateQuoteField('paymentTerms', event.target.value)} className="w-full resize-none rounded-xl border border-border bg-muted/40 px-3.5 py-3 text-sm leading-6 outline-none focus:border-primary" /></div>
                <div><label className="mb-2 block text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Discount</label><div className="grid grid-cols-2 gap-3"><Select value={quote.discountType || 'none'} onValueChange={(value) => updateQuoteField('discountType', value)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">No discount</SelectItem><SelectItem value="percentage">Percentage</SelectItem><SelectItem value="fixed">Fixed amount</SelectItem></SelectContent></Select><Input type="number" min="0" value={quote.discountValue ?? 0} disabled={!quote.discountType || quote.discountType === 'none'} onChange={(event) => updateQuoteField('discountValue', Math.max(0, numberValue(event.target.value)))} className="rounded-xl border border-border bg-muted/40 px-3.5 py-3 text-sm outline-none focus:border-primary disabled:opacity-40" /></div></div>
                <div><label className="mb-2 block text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Tax</label><Input type="number" min="0" value={quote.tax ?? 0} onChange={(event) => updateQuoteField('tax', Math.max(0, numberValue(event.target.value)))} className="w-full rounded-xl border border-border bg-muted/40 px-3.5 py-3 text-sm outline-none focus:border-primary" /></div>
                <div><label className="mb-2 block text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Deposit Percentage</label><div className="relative"><Input type="number" min="0" max="100" value={quote.depositPercentage ?? 0} onChange={(event) => updateQuoteField('depositPercentage', Math.min(100, Math.max(0, numberValue(event.target.value))))} className="w-full rounded-xl border border-border bg-muted/40 px-3.5 py-3 pr-10 text-sm outline-none focus:border-primary" /><span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground/70">%</span></div></div>
                <div><label className="mb-2 block text-[9px] font-sans uppercase tracking-widest text-muted-foreground/70">Notes</label><Textarea rows={5} value={quote.notes || ''} onChange={(event) => updateQuoteField('notes', event.target.value)} className="w-full resize-none rounded-xl border border-border bg-muted/40 px-3.5 py-3 text-sm leading-6 outline-none focus:border-primary" /></div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-white p-6 shadow-sm print:hidden">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div><p className="text-[10px] font-sans uppercase tracking-[0.25em]" style={{ color: PRIMARY }}>Quote Status</p><p className="mt-1 text-xs text-muted-foreground/70">Move the quote through the approval workflow.</p></div>
              <div className="flex flex-wrap gap-2">
                {statusOptions.map((option) => {
                  const active = quote.status === option.value;
                  const loadingStatus = actionLoading === `status-${option.value}`;
                  return <button key={option.value} type="button" onClick={() => void updateStatus(option.value)} disabled={active || actionLoading !== ''} className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-[10px] font-sans uppercase tracking-widest transition disabled:cursor-not-allowed ${active ? 'border-primary bg-primary text-white' : 'border-border bg-white text-muted-foreground hover:border-border'}`}>{loadingStatus && <Loader2 className="h-3 w-3 animate-spin" />}{!loadingStatus && active && <Check className="h-3 w-3" />}{option.label}</button>;
                })}
              </div>
            </div>
          </section>

          <div className="flex flex-col gap-3 pb-10 sm:flex-row sm:items-center sm:justify-between print:hidden">
            <Link href="/admin/quotes" className="inline-flex items-center gap-2 text-[10px] font-sans uppercase tracking-widest text-muted-foreground/70 hover:text-foreground"><ArrowLeft className="h-3 w-3" /> Back to quotes</Link>
            <div className="flex flex-wrap gap-2"><button type="button" onClick={() => window.location.reload()} className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-4 py-2.5 text-[10px] font-sans uppercase tracking-widest text-muted-foreground"><RefreshCw className="h-3 w-3" /> Reload</button><button type="button" onClick={saveQuote} disabled={saving} className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-[10px] font-sans uppercase tracking-widest text-white disabled:opacity-50" style={{ backgroundColor: PRIMARY }}>{saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />} Save Quote</button></div>
          </div>
        </div>
      </main>

      <style jsx global>{`
        @media print {
          @page { size: A4; margin: 12mm; }
          html, body { background: white !important; }
          body { color: #0f172a !important; }
          input, select, textarea { box-shadow: none !important; }
          * { border-radius: 0 !important; }
          .print\\:hidden { display: none !important; }
          .print\\:border-0 { border: 0 !important; }
        }
      `}</style>
    </>
  );
}

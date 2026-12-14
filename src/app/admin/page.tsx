'use client';

import { authClient } from '@/lib/auth-client';
import Link from 'next/link';
import { useMemo, useState, useEffect } from 'react';
import { format } from 'date-fns';
import { WarningCircle as AlertCircle, ArrowUpRight, CheckCircle as CheckCircle2, Clock as Clock3, FileText, Images as GalleryHorizontalEnd, SquaresFour as LayoutDashboard, Receipt, Users, Wallet, CalendarDots as CalendarDays, ArrowSquareOut as ExternalLink, TrendUp as TrendingUp } from "@phosphor-icons/react";

import { useCreator } from '@/context/CreatorContext';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/utils';
import CreatorOnboardingModal from '@/components/CreatorOnboardingModal';
import DashboardTour from '@/components/DashboardTour';
import { AdminPageHeader } from '@/components/ui/AdminPageHeader';
import { Separator } from '@/components/ui/separator';
import StatusBadge from '@/components/admin/StatusBadge';
import RecentActivityCarousel from '@/components/admin/RecentActivityCarousel';

// Types
interface DashboardStats {
  range: '7d' | '30d' | '90d' | '12m' | 'all';
  period: { start: string; end: string };
  monthlyPayments: Array<{ month: string; currency: string; total: number; windowStart: string; windowEnd: string }>;
  overview: {
    clients: number;
    newClients: number;
    activeClients: number;
    projects: number;
    newProjects: number;
    activeProjects: number;
    completedProjects: number;
    quotes: number;
    newQuotes: number;
    invoices: number;
    newInvoices: number;
    galleries: number;
    newGalleries: number;
  };
  finance: {
    periodQuotedValues: Array<{ currency: string; value: number }>;
    acceptedQuoteValues: Array<{ currency: string; value: number }>;
    periodInvoicedValues: Array<{ currency: string; value: number }>;
    periodPaidValues: Array<{ currency: string; value: number }>;
    overdueInvoices: number;
  };
  quotes: { statuses: Record<string, number>; periodStatuses: Record<string, number>; conversionRate: number };
  invoices: { statuses: Record<string, number> };
  galleries: { statuses: Record<string, number> };
  activity: Array<{ id: string; type: string; title: string; description: string; date: string }>;
  attention: {
    overdueInvoices: number;
    pendingQuotes: number;
    activeProjects: number;
    activeGalleries: number;
  };
}

interface AttentionQueue {
  overdueInvoices: Array<{ id: string; invoiceNumber: string; title: string; dueDate: string | null; total: number; currency: string }>;
  followUpQuotes: Array<{ id: string; title: string; validUntil: string | null; total: number; currency: string }>;
  upcomingDeadlines: Array<{ id: string; name: string; endDate: string | null; status: string }>;
}

interface CalendarEvent {
  id: string;
  title: string;
  description: string | null;
  startDate: string;
  endDate: string | null;
  category: 'Project' | 'Quotation' | 'Invoice' | 'Gallery' | 'Contract' | 'Studio event';
  status: string;
  sourceType: string;
  sourceId: string;
  relatedClientId?: string | null;
  relatedProjectId?: string | null;
  relatedQuoteId?: string | null;
  relatedInvoiceId?: string | null;
  relatedGalleryId?: string | null;
  isTentative?: boolean;
}

type Range = '7d' | '30d' | '90d' | '12m' | 'all';

const ranges: Array<{ value: Range; label: string }> = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: '12m', label: '12 months' },
  { value: 'all', label: 'all time' },
];

const rangeLabels: Record<string, string> = {
  '7d': 'last 7 days',
  '30d': 'last 30 days',
  '90d': 'last 90 days',
  '12m': 'last 12 months',
  all: 'all time',
};

function formatNumber(value: number) {
  return new Intl.NumberFormat('en-US').format(value);
}

function formatCurrencyTotals(values: Array<{ currency: string; value: number }>) {
  return values.length
    ? values.map(({ currency, value }) => `${currency} ${Number(value).toLocaleString('en-KE')}`).join(' · ')
    : '—';
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-KE', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(value));
}

function formatDateShort(value: string) {
  return new Intl.DateTimeFormat('en-KE', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(value));
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat('en-KE', { hour: 'numeric', minute: '2-digit' }).format(new Date(value));
}

function localDateKey(value: Date | string) {
  const date = typeof value === 'string' ? new Date(value) : value;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function eventHref(event: CalendarEvent) {
  switch (event.sourceType) {
    case 'project': return `/admin/projects/${event.sourceId}`;
    case 'quote': return `/admin/quotes/${event.sourceId}`;
    case 'invoice': return `/admin/invoices/${event.sourceId}`;
    case 'gallery': return `/admin/galleries/${event.sourceId}`;
    case 'contract': return `/admin/contracts/${event.sourceId}`;
    default: return '/admin/calendar';
  }
}

// Components
function Panel({ eyebrow, title, action, children, className = '' }: { eyebrow?: string; title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-sm ${className}`}>
      <div className="flex items-center justify-between gap-4 border-b border-border/70 px-4 py-3 sm:px-5">
        <div>
          {eyebrow && (
            <p className="text-[10px] font-sans font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              {eyebrow}
            </p>
          )}
          <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        </div>
        {action}
      </div>
      <div className="min-w-0 p-4 sm:p-5">{children}</div>
    </section>
  );
}

function MetricCard({ label, value, detail, href, icon, trend }: { label: string; value: string; detail: string; href: string; icon: React.ReactNode; trend?: { value: number; label: string } }) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-border bg-card shadow-sm transition-colors hover:border-primary/50"
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary dark:bg-primary/15 dark:text-primary">{icon}</span>
          <ArrowUpRight className="h-4 w-4 text-muted-foreground transition group-hover:text-primary" />
        </div>
        <p className="mt-4 text-[10px] font-sans uppercase tracking-[0.15em] text-muted-foreground">{label}</p>
        <p className="mt-1 break-words text-2xl font-semibold tracking-tight text-foreground tabular-nums [overflow-wrap:anywhere]">{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        {trend && (
          <p className="mt-2 flex items-center gap-1 text-xs font-medium text-[var(--color-success)] dark:text-[var(--color-success)]">
            <TrendingUp className="h-3 w-3" />
            {trend.value > 0 ? '+' : ''}{trend.value}% {trend.label}
          </p>
        )}
      </div>
    </Link>
  );
}

function AttentionItem({ icon, title, detail, count, href, urgent }: { icon: React.ReactNode; title: string; detail: string; count: number | string; href: string; urgent?: boolean }) {
  return (
    <Link
      href={href}
      className="flex min-w-0 items-center justify-between gap-3 px-4 py-4 transition hover:bg-muted/50 sm:gap-4 sm:px-5"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${urgent ? 'bg-destructive/10 text-destructive' : 'bg-[var(--color-warning)]/10 text-[var(--color-warning)]'}`}>
          {icon}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium">{title}</p>
          <p className="break-words text-sm text-muted-foreground">{detail}</p>
        </div>
      </div>
      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${urgent ? 'bg-destructive/10 text-destructive' : 'bg-[var(--color-warning)]/10 text-[var(--color-warning)]'}`}>
        {count}
      </span>
    </Link>
  );
}

function CalendarEventItem({ event, onClick }: { event: CalendarEvent; onClick?: () => void }) {
  const categoryMeta: Record<string, { icon: typeof LayoutDashboard; tone: string }> = {
    Project: { icon: LayoutDashboard, tone: 'bg-primary/10 text-primary' },
    Quotation: { icon: FileText, tone: 'bg-secondary/10 text-secondary-foreground' },
    Invoice: { icon: Receipt, tone: 'bg-[var(--color-warning)]/15 text-[var(--color-warning)]' },
    Gallery: { icon: GalleryHorizontalEnd, tone: 'bg-[var(--color-success)]/15 text-[var(--color-success)]' },
    Contract: { icon: FileText, tone: 'bg-muted text-muted-foreground' },
    'Studio event': { icon: CalendarDays, tone: 'bg-primary/10 text-primary' },
  };

  const meta = categoryMeta[event.category] ?? categoryMeta.Project;
  const Icon = meta.icon;
  const startDate = new Date(event.startDate);
  const isAllDay = !event.endDate || new Date(event.endDate).getTime() - startDate.getTime() >= 24 * 60 * 60 * 1000;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full min-w-0 items-start gap-2 rounded-xl border border-transparent p-3 transition hover:border-border hover:bg-muted/50 sm:gap-3"
    >
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${meta.tone}`}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 break-words text-left text-sm font-medium text-foreground">{event.title}</p>
        <p className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-left text-xs text-muted-foreground">
          <span>{event.category}</span>
          <span>·</span>
          <span>{isAllDay ? 'All day' : formatTime(event.startDate)}</span>
          {event.description && (
            <>
              <span>·</span>
              <span className="truncate max-w-[200px]">{event.description}</span>
            </>
          )}
        </p>
      </div>
      <StatusBadge status={event.status} />
    </button>
  );
}

function DateStrip({ selectedDate, onDateChange, eventsByDay }: { selectedDate: Date; onDateChange: (date: Date) => void; eventsByDay: Map<string, CalendarEvent[]> }) {
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() + i);
    return date;
  });

  return (
    <div className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-2 sm:-mx-5 sm:px-5" role="tablist" aria-label="Upcoming days">
      {days.map((date) => {
        const key = localDateKey(date);
        const dayEvents = eventsByDay.get(key) ?? [];
        const isSelected = localDateKey(selectedDate) === key;
        const isToday = date.toDateString() === today.toDateString();

        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => onDateChange(date)}
            className={`flex min-w-[64px] shrink-0 flex-col items-center gap-1.5 rounded-xl px-3 py-3 transition sm:px-4 ${isSelected ? 'bg-primary text-primary-foreground shadow-sm' : 'hover:bg-muted text-foreground'}`}
          >
            <span className={`text-[10px] font-sans uppercase tracking-widest ${isToday && !isSelected ? 'text-primary' : isSelected ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
              {isToday ? 'Today' : format(date, 'EEE')}
            </span>
            <span className={`text-xl font-semibold ${isSelected ? 'text-primary-foreground' : isToday ? 'text-primary' : 'text-foreground'}`}>
              {date.getDate()}
            </span>
            {dayEvents.length > 0 && (
              <span className={`text-[10px] font-medium ${isSelected ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground'} rounded-full px-1.5 py-0.5`}>
                {dayEvents.length}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function LoadingSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-36 animate-pulse rounded-2xl border border-border bg-card" />
      ))}
    </div>
  );
}

function EmptyState({ icon: Icon, title, description, action }: { icon: typeof CalendarDays; title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="h-6 w-6" />
      </span>
      <div>
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

// Main Dashboard Page
export default function StudioCommandCenterPage() {
  const { data: session, isPending } = authClient.useSession();
  const user = session?.user ?? null;
  const { activeCreator } = useCreator();
  const [range, setRange] = useState<'7d' | '30d' | '90d' | '12m' | 'all'>('30d');
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const [showDashboardTour, setShowDashboardTour] = useState(false);

  // Calendar state
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [calendarError, setCalendarError] = useState('');
  const [scheduleRetry, setScheduleRetry] = useState(0);
  const [attention, setAttention] = useState<AttentionQueue | null>(null);
  const [attentionLoading, setAttentionLoading] = useState(true);
  const [attentionError, setAttentionError] = useState('');
  const [attentionRetry, setAttentionRetry] = useState(0);
  const [selectedDate, setSelectedDate] = useState(() => new Date());

  const name = activeCreator?.name || user?.name || 'Creator';
  // Load the attention queue independently from reporting metrics.
  useEffect(() => {
    if (isPending || !user) return;
    let cancelled = false;
    const loadAttention = async () => {
      setAttentionLoading(true);
      setAttentionError('');
      try {
        const response = await fetch('/api/dashboard/attention', { cache: 'no-store' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to load your attention queue.');
        if (!cancelled) setAttention(data);
      } catch (err) {
        if (!cancelled) setAttentionError(err instanceof Error ? err.message : 'Unable to load your attention queue.');
      } finally {
        if (!cancelled) setAttentionLoading(false);
      }
    };
    void loadAttention();
    return () => { cancelled = true; };
  }, [isPending, user, attentionRetry]);

  // Fetch dashboard stats
  useEffect(() => {
    if (isPending || !user) return;
    const loadStats = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`/api/dashboard/stats?range=${range}`, { cache: 'no-store' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load dashboard data.');
        setStats(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
      } finally {
        setLoading(false);
      }
    };
    void loadStats();
  }, [isPending, user, range]);

  // Fetch calendar events for next 7 days
  useEffect(() => {
    if (!user) return;
    const loadCalendarEvents = async () => {
      setCalendarLoading(true);
      setCalendarError('');
      try {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        const end = new Date(start);
        end.setDate(start.getDate() + 6);
        end.setHours(23, 59, 59, 999);

        const params = new URLSearchParams({
          start: start.toISOString(),
          end: end.toISOString(),
        });

        const res = await fetch(`/api/calendar?${params.toString()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error('Failed to load calendar events');
        const data = await res.json();
        setCalendarEvents(Array.isArray(data) ? data : []);
      } catch (err) {
        setCalendarError(err instanceof Error ? err.message : 'Failed to load calendar events.');
      } finally {
        setCalendarLoading(false);
      }
    };
    void loadCalendarEvents();
  }, [user, scheduleRetry]);

  // Check onboarding eligibility
  useEffect(() => {
    if (!user || onboardingDismissed) return;
    let cancelled = false;

    async function checkOnboarding() {
      try {
        const res = await fetch("/api/onboarding", { cache: "no-store" });
        const data = await res.json();
        if (!cancelled) {
          // Only show onboarding if status is explicitly "incomplete" AND user has an established account
          // Don't show if user is newly provisioned (no local record yet)
          if (data.eligible === true && data.user?.id) {
            setShowOnboarding(true);
          }
        }
      } catch {
        // Onboarding eligibility is non-blocking; keep dashboard data visible.
      }
    }

    void checkOnboarding();
    return () => { cancelled = true; };
  }, [user, onboardingDismissed]);

  // Add guided dashboard tour after first onboarding dismissal
  useEffect(() => {
    if (!onboardingDismissed) return;
    let cancelled = false;

    async function startTour() {
      try {
        // Small delay to let dashboard render first
        await new Promise((resolve) => setTimeout(resolve, 500));
        // Show tour steps - this will render overlay tour after dismissal
        setShowDashboardTour(true);
      } catch {
        // Ignore tour errors.
      }
    }

    void startTour();
    return () => { cancelled = true; };
  }, [onboardingDismissed]);

  // Group events by day for the selected date
  const eventsByDay = useMemo(() => {
    const grouped = new Map<string, CalendarEvent[]>();
    calendarEvents.forEach(event => {
      const date = new Date(event.startDate);
      if (isNaN(date.getTime())) return;
      const key = localDateKey(date);
      grouped.set(key, [...(grouped.get(key) ?? []), event]);
    });
    return grouped;
  }, [calendarEvents]);

  const selectedDayEvents = useMemo(() => {
    const key = localDateKey(selectedDate);
    return eventsByDay.get(key) ?? [];
  }, [eventsByDay, selectedDate]);

  const allUpcomingEvents = useMemo(() => {
    return [...calendarEvents].sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
  }, [calendarEvents]);

  if (isPending) {
    // Don't replace server-rendered content during hydration
    // Return null to preserve the SSR output; client will hydrate seamlessly
    return null;
  }

  return (
    <main className="admin-dashboard-page bg-background">
      <div className="ui-shell pt-4 sm:pt-5">
        <AdminPageHeader
          title="Studio Command Center"
          description={`${format(new Date(), 'EEEE, MMMM d')} · Welcome back, ${name.split(' ')[0]}.`}
          primaryAction={
            <Button asChild>
              <Link href="/admin/calendar">
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
                Open calendar
              </Link>
            </Button>
          }
        />
      </div>
      <div className="ui-shell admin-dashboard-content py-4 sm:py-5">
        <RecentActivityCarousel
  items={stats?.activity?.map(item => ({
    id: item.id,
    module: item.type,
    eventType: "created",
    title: item.title,
    description: item.description,
    href: `/admin/${item.type}`,
    createdAt: item.date,
    unread: false,
    pinnedAt: null,
    reminderAt: null,
    score: 0,
    attention: false,
    actorType: "user",
    contextualActions: [],
    groupCount: undefined,
    groupItems: undefined,
    thumbnailUrl: undefined,
    mediaType: undefined,
  })) || []}
  loading={loading && !stats}
  error={!!error}
  onMutate={async (id, action) => {
    console.log('Mutate:', id, action);
  }}
  onDismissUndo={(id) => {
    console.log('Undo dismiss:', id);
  }}
  undoItem={undefined}
  onLoadMore={() => {}}
  hasMore={false}
  onFilterChange={(filter) => console.log('Filter:', filter)}
  onModuleFilterChange={(module) => console.log('Module filter:', module)}
  filters={['all', 'attention', 'pinned']}
  availableModules={['galleries', 'projects', 'clients', 'quotes', 'invoices', 'payments', 'contracts', 'media', 'portfolio', 'bookings', 'tasks', 'team', 'analytics']}
  currentFilter="all"
  currentModuleFilter={null}
/>
        <div className="mb-6 grid min-w-0 gap-4 xl:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.65fr)] 2xl:gap-6">
          <Panel eyebrow="Priority queue" title="Needs your attention" className="min-w-0 xl:sticky xl:top-20 xl:self-start">
            {attentionLoading && !attention ? <div className="space-y-3" role="status" aria-label="Loading attention queue">{[0, 1, 2].map((item) => <div key={item} className="h-14 animate-pulse rounded-lg border border-border" />)}</div> : attentionError && !attention ? <EmptyState icon={AlertCircle} title="Attention queue unavailable" description={attentionError} action={<Button variant="outline" onClick={() => setAttentionRetry((attempt) => attempt + 1)}>Retry</Button>} /> : <>
              {attentionError && <div role="status" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"><span>Could not refresh the attention queue.</span><Button variant="outline" size="sm" onClick={() => setAttentionRetry((attempt) => attempt + 1)}>Retry</Button></div>}
              <div className="divide-y divide-border/50">
                {attention?.overdueInvoices.map((invoice) => <AttentionItem key={`invoice-${invoice.id}`} urgent icon={<Receipt className="h-4 w-4" />} title={`Overdue · ${invoice.invoiceNumber}`} detail={`${invoice.currency} ${Number(invoice.total).toLocaleString('en-KE')} · due ${invoice.dueDate ? formatDateShort(invoice.dueDate) : 'date unavailable'}`} count="Overdue" href={`/admin/invoices?status=overdue&search=${encodeURIComponent(invoice.invoiceNumber)}`} />)}
                {attention?.followUpQuotes.map((quote) => <AttentionItem key={`quote-${quote.id}`} icon={<FileText className="h-4 w-4" />} title={`Follow up · ${quote.title}`} detail={`${quote.currency} ${Number(quote.total).toLocaleString('en-KE')}${quote.validUntil ? ` · valid until ${formatDateShort(quote.validUntil)}` : ''}`} count="Sent" href={`/admin/quotes?status=sent&search=${encodeURIComponent(quote.title)}`} />)}
                {attention?.upcomingDeadlines.map((project) => <AttentionItem key={`deadline-${project.id}`} icon={<Clock3 className="h-4 w-4" />} title={`Deadline · ${project.name}`} detail={project.endDate ? formatDateShort(project.endDate) : 'Upcoming'} count="Soon" href={`/admin/projects/${project.id}`} />)}
                {!attentionError && attention && !attention.overdueInvoices.length && !attention.followUpQuotes.length && !attention.upcomingDeadlines.length && <div className="px-4 py-8 text-center"><CheckCircle2 className="mx-auto h-9 w-9 text-primary" /><p className="mt-3 text-sm font-medium">All caught up</p><p className="mt-1 text-sm text-muted-foreground">No overdue invoices, sent quotes, or near-term project deadlines.</p></div>}
              </div>
            </>}
          </Panel>
          <Panel eyebrow="Schedule" title="Next 7 days" className="min-w-0" action={<Link href="/admin/calendar" className="flex items-center gap-1 text-sm text-primary hover:underline">Full calendar <ExternalLink className="h-3 w-3" /></Link>}>
            {calendarLoading && !calendarEvents.length ? <div className="space-y-3" role="status" aria-label="Loading schedule">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-lg border border-border" />)}</div> : calendarError && !calendarEvents.length ? <EmptyState icon={AlertCircle} title="Calendar unavailable" description={calendarError} action={<Button variant="outline" onClick={() => setScheduleRetry((attempt) => attempt + 1)}>Retry</Button>} /> : <>
              {calendarError && <div role="status" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"><span>Could not refresh the schedule. Showing the last loaded events.</span><Button variant="outline" size="sm" onClick={() => setScheduleRetry((attempt) => attempt + 1)}>Retry</Button></div>}
              <DateStrip selectedDate={selectedDate} onDateChange={setSelectedDate} eventsByDay={eventsByDay} />
              <div className="mt-4 space-y-2">{selectedDayEvents.length ? <p className="text-sm font-medium">{selectedDayEvents.length} event{selectedDayEvents.length !== 1 ? 's' : ''} · {formatDateShort(selectedDate.toISOString())}</p> : <p className="text-sm text-muted-foreground">No events on {formatDateShort(selectedDate.toISOString())}{allUpcomingEvents.length ? ` · Next ${Math.min(5, allUpcomingEvents.length)} upcoming` : ''}</p>}
                {(selectedDayEvents.length ? selectedDayEvents : allUpcomingEvents.slice(0, 5)).map(event => <CalendarEventItem key={event.id} event={event} onClick={() => { window.location.href = eventHref(event); }} />)}
                {!allUpcomingEvents.length && <EmptyState icon={CalendarDays} title="No upcoming events" description="Add studio dates or connect a project milestone to your schedule." action={<Link href="/admin/calendar"><Button variant="outline">Schedule something</Button></Link>} />}
              </div>
            </>}
          </Panel>
        </div>
        {stats && loading && <p className="mb-3 text-xs text-muted-foreground" role="status">Updating to {rangeLabels[range]} · previous results remain visible.</p>}
        {error && <div role="alert" className="mb-6 flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive dark:border-destructive/30 dark:bg-destructive/10 dark:text-destructive"><AlertCircle className="h-4 w-4 shrink-0" /><span>{error}</span><Button variant="outline" size="sm" onClick={() => setRange(range)}>Retry reporting</Button></div>}
        {loading && !stats && <LoadingSkeleton count={6} />}
        {stats && <>
          <Panel className="mb-6" eyebrow="Business pulse" title={`Performance ${rangeLabels[stats.range]}`} action={<div className="flex flex-wrap items-center gap-1" role="group" aria-label="Reporting period">{ranges.map((option) => <Button key={option.value} type="button" onClick={() => setRange(option.value)} variant={range === option.value ? 'secondary' : 'ghost'} size="sm" aria-pressed={range === option.value}>{option.label}</Button>)}</div>}><div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-4 gap-3">
            <MetricCard label="Quoted" value={formatCurrencyTotals(stats.finance.periodQuotedValues)} detail="In selected period · by currency" href="/admin/quotes" icon={<FileText className="h-4 w-4" />} />
            <MetricCard label="Invoiced" value={formatCurrencyTotals(stats.finance.periodInvoicedValues)} detail={`${stats.overview.newInvoices} new invoices · by currency`} href="/admin/invoices" icon={<Receipt className="h-4 w-4" />} />
            <MetricCard label="Collected" value={formatCurrencyTotals(stats.finance.periodPaidValues)} detail="Confirmed payments · by currency" href="/admin/payments" icon={<Wallet className="h-4 w-4" />} />
            <MetricCard label="Won quote value" value={formatCurrencyTotals(stats.finance.acceptedQuoteValues)} detail={`${stats.quotes.conversionRate}% won of decided · by currency`} href="/admin/quotes" icon={<CheckCircle2 className="h-4 w-4" />} />
            <MetricCard label="Overdue invoices" value={formatNumber(stats.finance.overdueInvoices)} detail="Past due" href="/admin/invoices?status=overdue" icon={<Clock3 className="h-4 w-4" />} />
          </div></Panel>
          <div className="mb-6 grid grid-cols-1 gap-3 text-sm text-muted-foreground sm:grid-cols-3" aria-label="Workspace summary"><Link href="/admin/projects?status=active" className="rounded-xl border border-border bg-muted/30 px-4 py-3 hover:bg-muted/60">{formatNumber(stats.overview.activeProjects)} active projects</Link><Link href="/admin/galleries" className="rounded-xl border border-border bg-muted/30 px-4 py-3 hover:bg-muted/60">{formatNumber(stats.attention.activeGalleries)} live galleries</Link><Link href="/admin/clients" className="rounded-xl border border-border bg-muted/30 px-4 py-3 hover:bg-muted/60">{formatNumber(stats.overview.activeClients)} active clients</Link></div>
          <Panel className="mb-6" eyebrow="Selected period" title="Monthly confirmed payments"><p className="mb-4 text-sm text-muted-foreground">Confirmed payments grouped by recorded payment date and currency. Window: {new Date(stats.period.start).toLocaleDateString('en-KE')} – {new Date(new Date(stats.period.end).getTime() - 1).toLocaleDateString('en-KE')}.</p><div className="flex flex-wrap gap-3">{(stats.monthlyPayments ?? []).map((payment) => <Link key={payment.month + payment.currency} href={`/admin/payments?status=confirmed&from=${payment.windowStart.slice(0, 10)}&to=${payment.windowEnd.slice(0, 10)}`} className="min-w-40 rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm hover:bg-muted/60"><span className="block font-medium">{payment.month} · {payment.currency}</span><span className="mt-1 block tabular-nums">{payment.currency} {payment.total.toLocaleString('en-KE')}</span></Link>)}{!stats.monthlyPayments?.length && <p className="text-sm text-muted-foreground">No confirmed payments in this date window.</p>}</div><p className="mt-2 text-xs text-muted-foreground">Monthly amounts use month boundaries intersected with the selected reporting range.</p></Panel>
          <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)] 2xl:gap-6"><Panel eyebrow="Workspace" title="Recent activity"><div className="divide-y divide-border/50">{stats.activity.length ? stats.activity.map(item => <div key={item.id} className="flex items-center gap-3 px-5 py-3.5 border-b border-border/50 last:border-0"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">{item.type === 'clients' ? <Users className="h-4 w-4" /> : item.type === 'projects' ? <LayoutDashboard className="h-4 w-4" /> : item.type === 'invoices' ? <Receipt className="h-4 w-4" /> : <FileText className="h-4 w-4" />}</span><div className="min-w-0 flex-1"><p className="text-sm font-medium">{item.title}</p><p className="truncate text-sm text-muted-foreground">{item.description}</p></div><time className="shrink-0 text-xs text-muted-foreground">{formatDate(item.date)}</time></div>) : <div className="py-6 text-sm text-muted-foreground">No activity yet. Activity appears after supported records are created.</div>}</div><div className="mt-3 text-right"><Link href="/admin/activity" className="text-sm text-primary hover:underline">View all activity</Link></div></Panel><Panel eyebrow="Commercial health" title="Quote pipeline"><div className="space-y-4">{([['Draft', 'draft', Number(stats.quotes.periodStatuses.draft || 0)], ['Sent', 'sent', Number(stats.quotes.periodStatuses.sent || 0)], ['Accepted', 'accepted', Number(stats.quotes.periodStatuses.accepted || 0)], ['Rejected', 'rejected', Number(stats.quotes.periodStatuses.rejected || 0)], ['Invoiced', 'invoiced', Number(stats.quotes.periodStatuses.invoiced || 0)]] as Array<[string, string, number]>).map(([label, status, value]) => <Link key={label} href={`/admin/quotes?status=${status}&from=${stats.period.start.slice(0, 10)}&to=${new Date(new Date(stats.period.end).getTime() - 1).toISOString().slice(0, 10)}`} className="block rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><div className="mb-1.5 flex justify-between text-xs"><span className="text-muted-foreground">{label}</span><span className="font-semibold">{formatNumber(value)}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.round(value / Math.max(stats.overview.newQuotes, 1) * 100))}%` }} /></div></Link>)}<p className="text-xs text-muted-foreground">Quotes created: {new Date(stats.period.start).toLocaleDateString('en-KE')} – {new Date(new Date(stats.period.end).getTime() - 1).toLocaleDateString('en-KE')}.</p><Separator /><p className="text-xs text-muted-foreground">Won quote rate</p><p className="text-2xl font-semibold">{stats.quotes.conversionRate}%</p><p className="text-sm text-muted-foreground">Accepted and invoiced ÷ (accepted, invoiced, rejected). Draft and sent quotes are undecided and excluded.</p></div></Panel></div>
        </>}
        {showOnboarding && <CreatorOnboardingModal isOpen={showOnboarding} onClose={() => { setShowOnboarding(false); setOnboardingDismissed(true); }} onComplete={() => { setShowOnboarding(false); setOnboardingDismissed(true); }} onDismiss={() => { setShowOnboarding(false); setOnboardingDismissed(true); }} />}
        {showDashboardTour && <DashboardTour onClose={() => setShowDashboardTour(false)} />}
      </div>
    </main>
  );
}
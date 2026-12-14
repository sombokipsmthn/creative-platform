'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import {
  Activity,
  ChevronDown,
  ChevronRight,
  Ellipsis,
  FileText,
  FolderKanban,
  GalleryHorizontalEnd,
  Pin,
  Receipt,
  Users,
  MoreHorizontal,
  X,
  RotateCcw,
  Trash2,
  Bell,
  Clock,
  Calendar,
  AlertCircle,
  Check,
  Mail,
  Download,
  MessageSquare,
  ExternalLink,
  FolderOpen,
  Eye
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ActivityRow } from '@/components/admin/ActivityRow';
import { ReminderPicker } from '@/components/admin/ReminderPicker';
import { cn } from '@/lib/utils';

type ActivityItem = {
  id: string;
  module: string;
  eventType: string;
  title: string;
  description: string | null;
  href: string;
  createdAt: string;
  unread: boolean;
  pinnedAt: string | null;
  reminderAt: string | null;
  score?: number;
  attention?: boolean;
  actorType?: string;
  contextualActions?: Array<{ label: string; action?: string; href?: string }>;
  groupCount?: number;
  groupItems?: ActivityItem[];
};

type Filter = 'all' | 'attention' | 'pinned';

const icons: Record<string, typeof Activity> = {
  clients: Users,
  projects: FolderKanban,
  galleries: GalleryHorizontalEnd,
  quotes: FileText,
  invoices: Receipt,
  contracts: FileText,
  media: GalleryHorizontalEnd,
  portfolio: GalleryHorizontalEnd,
  bookings: FolderOpen,
  tasks: FolderKanban,
  team: Users,
  analytics: Activity,
};

const moduleLabels: Record<string, string> = {
  clients: "Clients",
  projects: "Projects",
  galleries: "Galleries",
  quotes: "Quotations",
  invoices: "Invoices",
  payments: "Payments",
  contracts: "Contracts",
  media: "Media",
  portfolio: "Portfolio",
  bookings: "Bookings",
  tasks: "Tasks",
  team: "Team",
  analytics: "Analytics",
};

export default function RecentActivity() {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [moduleFilter, setModuleFilter] = useState<string | null>(null);
  const [availableModules, setAvailableModules] = useState<string[]>([]);
  const [showModuleFilter, setShowModuleFilter] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [undo, setUndo] = useState<{ id: string; item: ActivityItem } | null>(null);
  const [showReminderPicker, setShowReminderPicker] = useState(false);
  const [reminderTargetId, setReminderTargetId] = useState<string | null>(null);
  const [isReminderMode, setIsReminderMode] = useState<'remind' | 'snooze'>('remind');
  const [touchStart, setTouchStart] = useState<{ x: number; y: number; time: number } | null>(null);
  const [swipeOffset, setSwipeOffset] = useState<Record<string, number>>({});

  useEffect(() => {
    const stored = window.localStorage.getItem('recent-activity-collapsed');
    if (stored !== null) {
      setCollapsed(stored === 'true');
    }
    const updateViewport = () => setMobile(window.matchMedia('(max-width: 639px)').matches);
    updateViewport();
    window.addEventListener('resize', updateViewport);
    return () => window.removeEventListener('resize', updateViewport);
  }, []);

  const load = useCallback(async () => {
    setError(false);
    try {
      const response = await fetch(
        `/api/activity?limit=20&filter=${filter}${moduleFilter ? `&module=${encodeURIComponent(moduleFilter)}` : ''}&grouped=true`,
        { cache: 'no-store' }
      );
      if (!response.ok) throw new Error('Feed unavailable');
      const data = await response.json() as { items?: ActivityItem[]; filters?: Array<{ module: string }> };
      setItems(data.items ?? []);
      setAvailableModules((data.filters ?? []).map((item) => item.module).filter((item) => item !== 'access'));
      setShowModuleFilter(Boolean(data.filters?.length));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [filter, moduleFilter]);

  useEffect(() => { void load(); }, [load]);

  const mutate = async (id: string, action: string, value?: string) => {
    const snapshot = items;
    if (action === 'dismiss') {
      const dismissed = items.find((item) => item.id === id);
      setItems((current) => current.filter((item) => item.id !== id));
      if (dismissed) setUndo({ id, item: dismissed });
    } else if (action === 'pin' || action === 'unpin' || action === 'read' || action === 'unread') {
      setItems((current) => current.map((item) =>
        item.id === id
          ? {
              ...item,
              pinnedAt: action === 'pin' ? new Date().toISOString() : action === 'unpin' ? null : item.pinnedAt,
              unread: action === 'read' ? false : action === 'unread' ? true : item.unread
            }
          : item
      ));
    } else if (action === 'remind' || action === 'snooze') {
      // These are handled by the API call below
    }
    try {
      const response = await fetch(`/api/activity/${id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action, value })
      });
      if (!response.ok) throw new Error('Update failed');
      if (action === 'dismiss') {
        window.setTimeout(() => setUndo((current) => current?.id === id ? null : current), 6000);
      }
      if (action === 'undo-dismiss' && undo?.id === id) {
        setItems((current) => [undo.item, ...current]);
      }
      void load();
    } catch {
      setItems(snapshot);
      setError(true);
    }
  };

  const handleReminderOpen = (id: string, mode: 'remind' | 'snooze') => {
    setReminderTargetId(id);
    setIsReminderMode(mode);
    setShowReminderPicker(true);
  };

  const handleReminderSet = async (date: Date) => {
    if (!reminderTargetId) return;
    const action = isReminderMode === 'remind' ? 'remind' : 'snooze';
    await mutate(reminderTargetId, action, date.toISOString());
    setShowReminderPicker(false);
    setReminderTargetId(null);
  };

  const visible = useMemo(() => items.slice(0, 5), [items]);

  const toggleCollapsed = () => setCollapsed((value) => {
    const next = !value;
    window.localStorage.setItem('recent-activity-collapsed', String(next));
    return next;
  });

  // Touch handlers for swipe-to-dismiss on mobile
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const handleTouchStart = (e: React.TouchEvent, itemId: string) => {
    const now = new Date();
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, time: now.getTime() };
    setSwipeOffset(prev => ({ ...prev, [itemId]: 0 }));
  };

  const handleTouchMove = (e: React.TouchEvent, itemId: string) => {
    if (!touchStartRef.current) return;
    const deltaX = e.touches[0].clientX - touchStartRef.current.x;
    if (deltaX < 0 && Math.abs(deltaX) > Math.abs(e.touches[0].clientY - touchStartRef.current.y)) {
      e.preventDefault();
      setSwipeOffset(prev => ({ ...prev, [itemId]: Math.max(deltaX, -120) }));
    }
  };

  const handleTouchEnd = async (e: React.TouchEvent, itemId: string) => {
    if (!touchStartRef.current) return;
    const now = new Date();
    const deltaX = e.changedTouches[0].clientX - touchStartRef.current.x;
    const deltaTime = now.getTime() - touchStartRef.current.time;

    setSwipeOffset(prev => ({ ...prev, [itemId]: 0 }));
    touchStartRef.current = null;

    // Swipe left more than 80px and fast enough = dismiss
    if (deltaX < -80 && deltaTime < 300) {
      await mutate(itemId, 'dismiss');
    }
  };

  const renderItem = (item: ActivityItem, index: number) => {
    const isSwiping = swipeOffset[item.id] !== undefined && swipeOffset[item.id] !== 0;

    return (
      <div
        key={item.id}
        className={cn(
          "group relative min-h-12 items-center gap-2 py-2",
          mobile && index >= 3 && !item.groupCount ? 'hidden' : 'flex',
          isSwiping && 'animate-none'
        )}
        style={{ transform: isSwiping ? `translateX(${swipeOffset[item.id]}px)` : undefined }}
        onTouchStart={(e) => handleTouchStart(e, item.id)}
        onTouchMove={(e) => handleTouchMove(e, item.id)}
        onTouchEnd={(e) => handleTouchEnd(e, item.id)}
      >
        <ActivityRow
          item={item}
          index={index}
          mobile={mobile}
          onMutate={mutate}
          onDismissUndo={(id) => {
            if (undo?.id === id) {
              mutate(id, 'undo-dismiss');
              setUndo(null);
            }
          }}
          undoItem={undo}
        />

        {/* Swipe dismiss indicator */}
        {mobile && (
          <div
            className="absolute right-0 top-0 bottom-0 w-20 flex items-center justify-center text-destructive opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
            style={{ transform: `translateX(${Math.min(0, (swipeOffset[item.id] || 0) + 20)}px)` }}
          >
            <Trash2 className="h-5 w-5" />
          </div>
        )}
      </div>
    );
  };

  return (
    <section aria-labelledby="recent-activity-heading" className="mb-5 border-b border-border/70 pb-2">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-expanded={!collapsed}
          className="inline-flex min-h-10 items-center gap-2 rounded-md text-left text-lg font-semibold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {collapsed ? <ChevronRight className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
          <span id="recent-activity-heading">Recent</span>
          {items.some((item) => item.unread) && <span aria-label="Unread activity" className="h-2 w-2 rounded-full bg-primary" />}
        </button>
        <div className="flex items-center gap-1" role="group" aria-label="Recent activity filter">
          {(['all', 'attention', 'pinned'] as const).map((value) => (
            <Button
              key={value}
              type="button"
              variant={filter === value ? 'secondary' : 'ghost'}
              size="sm"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {value === 'all' ? 'All' : value === 'attention' ? 'Needs attention' : 'Pinned'}
            </Button>
          ))}
          {showModuleFilter && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="sm">
                  {moduleFilter ? `Module: ${moduleLabels[moduleFilter] ?? moduleFilter}` : 'Filter'}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setModuleFilter(null)}>All modules</DropdownMenuItem>
                <DropdownMenuSeparator />
                {[['galleries', 'Galleries'], ['projects', 'Projects'], ['clients', 'Clients'], ['quotes', 'Quotations'], ['invoices', 'Invoices'], ['payments', 'Payments'], ['contracts', 'Contracts'], ['media', 'Media'], ['portfolio', 'Portfolio'], ['bookings', 'Bookings'], ['tasks', 'Tasks'], ['team', 'Team'], ['analytics', 'Analytics']]
                  .filter(([key]) => availableModules.includes(key))
                  .map(([key, label]) => (
                    <DropdownMenuItem key={key} onSelect={() => setModuleFilter(key)}>{label}</DropdownMenuItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Button asChild type="button" variant="ghost" size="sm">
            <Link href="/admin/activity">View all activity</Link>
          </Button>
        </div>
      </div>
      {!collapsed && (
        <div className="mt-1">
          {loading && (
            <div className="space-y-2 py-3" role="status" aria-label="Loading recent activity">
              <div className="h-5 w-2/3 animate-pulse rounded bg-muted" />
              <div className="h-5 w-1/2 animate-pulse rounded bg-muted" />
            </div>
          )}
          {error && (
            <div className="flex items-center justify-between py-3 text-sm text-destructive" role="alert">
              Could not load activity.
              <Button variant="ghost" size="sm" onClick={() => void load()}>Retry</Button>
            </div>
          )}
          {!loading && !error && visible.length === 0 && (
            <p className="py-4 text-sm text-muted-foreground">No recent activity in this view.</p>
          )}
          {!loading && !error && (
            <ul className="divide-y divide-border/60">
              {visible.map((item, index) => renderItem(item, index))}
            </ul>
          )}
          {undo && (
            <div className="flex items-center justify-between py-2 text-sm" role="status">
              Activity dismissed.
              <Button type="button" variant="link" size="sm" onClick={() => {
                mutate(undo.id, 'undo-dismiss');
                setUndo(null);
              }}>
                Undo
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Reminder Picker */}
      <ReminderPicker
        open={showReminderPicker}
        onOpenChange={setShowReminderPicker}
        onSetReminder={handleReminderSet}
        onSetSnooze={handleReminderSet}
        mode={isReminderMode}
      />
    </section>
  );
}
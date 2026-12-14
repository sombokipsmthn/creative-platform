'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { Activity, Search, ChevronDown, ChevronRight, MoreHorizontal, Pin, Trash2, Clock, Bell, Calendar, Check, Mail, Download, MessageSquare, ExternalLink, FolderOpen, Eye, AlertCircle, X, RotateCcw } from 'lucide-react';
import { AdminPageHeader } from '@/components/ui/AdminPageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ActivityRow } from '@/components/admin/ActivityRow';
import { cn } from '@/lib/utils';

type Item = {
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
  groupItems?: Item[];
};

const moduleLabels: Record<string, string> = {
  galleries: 'Galleries',
  projects: 'Projects',
  clients: 'Clients',
  quotes: 'Quotations',
  invoices: 'Invoices',
  payments: 'Payments',
  contracts: 'Contracts',
  media: 'Media',
  portfolio: 'Portfolio',
  bookings: 'Bookings',
  tasks: 'Tasks',
  team: 'Team',
  analytics: 'Analytics',
};

export default function ActivityHistoryPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [modules, setModules] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [recentAccess, setRecentAccess] = useState<Item[]>([]);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [showReminderPicker, setShowReminderPicker] = useState(false);
  const [reminderTargetId, setReminderTargetId] = useState<string | null>(null);
  const [isReminderMode, setIsReminderMode] = useState<'remind' | 'snooze'>('remind');
  const [undo, setUndo] = useState<{ id: string; item: Item } | null>(null);

  const load = useCallback(async (append = false, cursorValue: string | null = null) => {
    setLoading(true);
    setError(false);
    try {
      const params = new URLSearchParams({
        limit: '30',
        filter,
        ...(moduleFilter !== 'all' ? { module: moduleFilter } : {}),
        ...(search ? { search } : {}),
        ...(append && cursorValue ? { cursor: cursorValue } : {}),
        includeAccess: 'true',
        includeDismissed: 'true',
        grouped: 'true'
      });
      const response = await fetch(`/api/activity?${params}`, { cache: 'no-store' });
      if (!response.ok) throw new Error('Activity history unavailable');
      const data = await response.json() as {
        items?: Item[];
        recentAccess?: Item[];
        nextCursor?: string | null;
        filters?: Array<{ module: string }>
      };
      setModules((data.filters ?? []).map((entry) => entry.module));
      setRecentAccess((data.recentAccess ?? []) as Item[]);
      setItems((current) => append ? [...current, ...(data.items ?? [])] : data.items ?? []);
      setNextCursor(data.nextCursor ?? null);
      setCursor(data.nextCursor ?? null);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [filter, search, moduleFilter]);

  useEffect(() => {
    setCursor(null);
    setItems([]);
    void load(false);
  }, [filter, search, moduleFilter]);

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

  const toggleGroup = (groupId: string) => {
    setExpandedGroups(prev => {
      const next = new Set(prev);
      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }
      return next;
    });
  };

  const isGrouped = (item: Item) => Boolean(item.groupCount && item.groupCount > 1);

  return (
    <main className="ui-shell py-5 sm:py-7">
      <AdminPageHeader
        title="Activity"
        description="A chronological record of recent workspace work."
        primaryAction={
          <Button asChild variant="outline">
            <Link href="/admin">Back to dashboard</Link>
          </Button>
        }
      />
      <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <Tabs value={filter} onValueChange={setFilter}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="attention">Needs attention</TabsTrigger>
              <TabsTrigger value="pinned">Pinned</TabsTrigger>
            </TabsList>
          </Tabs>
          <Button variant="ghost" size="sm" onClick={() => void fetch('/api/activity/read-all', { method: 'POST' }).then(() => void load())}>
            Mark all read
          </Button>
        </div>
        <select
          aria-label="Filter by module"
          value={moduleFilter}
          onChange={(event) => setModuleFilter(event.target.value)}
          className="ui-select w-full sm:max-w-48"
        >
          <option value="all">All modules</option>
          {modules.map((module) => (
            <option key={module} value={module}>{moduleLabels[module] ?? module}</option>
          ))}
        </select>
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search activity"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search activity"
            className="pl-9"
          />
        </div>
      </div>

      {error && (
        <div role="alert" className="py-8 text-sm text-destructive">
          Could not load activity history.
          <Button variant="link" onClick={() => void load()}>Retry</Button>
        </div>
      )}

      {recentAccess.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 text-base font-semibold">Recently accessed</h2>
          <div className="divide-y divide-border border-y border-border">
            {recentAccess.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="flex min-h-12 items-center gap-3 py-2"
              >
                <Activity className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{item.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{item.description}</span>
                </span>
                <time className="shrink-0 text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                </time>
              </Link>
            ))}
          </div>
        </section>
      )}

      {!error && (
        <div className="mt-4 divide-y divide-border border-y border-border">
          {items.map((item) => {
            const grouped = isGrouped(item);
            const isExpanded = expandedGroups.has(item.id);

            return (
              <div key={item.id} className={cn(grouped && "bg-muted/30")}>
                <div className="flex min-h-14 items-center gap-3 py-3">
                  <ActivityRow
                    item={item}
                    index={0}
                    mobile={false}
                    onMutate={mutate}
                    onDismissUndo={(id) => {
                      if (undo?.id === id) {
                        mutate(id, 'undo-dismiss');
                        setUndo(null);
                      }
                    }}
                    undoItem={undo}
                  />
                  {grouped && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => toggleGroup(item.id)}
                      className="ml-auto shrink-0"
                      aria-label={isExpanded ? "Collapse group" : "Expand group"}
                    >
                      {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </Button>
                  )}
                </div>

                {grouped && isExpanded && item.groupItems && (
                  <div className="ml-10 border-l border-border/50 pl-2 py-1 space-y-1">
                    {item.groupItems.map((groupItem, groupIndex) => (
                      <div key={groupItem.id} className="flex min-h-12 items-center gap-3 py-2">
                        <ActivityRow
                          item={groupItem}
                          index={groupIndex}
                          mobile={false}
                          onMutate={mutate}
                          onDismissUndo={(id) => {
                            if (undo?.id === id) {
                              mutate(id, 'undo-dismiss');
                              setUndo(null);
                            }
                          }}
                          undoItem={undo}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {!loading && !items.length && (
            <p className="py-10 text-center text-sm text-muted-foreground">No activity found.</p>
          )}
          {loading && (
            <p className="py-4 text-sm text-muted-foreground" role="status">Loading activity…</p>
          )}
        </div>
      )}

      {undo && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg border border-border bg-card p-4 shadow-lg animate-in slide-in-from-bottom-2" role="status">
          <span className="text-sm">Activity dismissed.</span>
          <Button type="button" variant="link" size="sm" onClick={() => {
            mutate(undo.id, 'undo-dismiss');
            setUndo(null);
          }}>
            Undo
          </Button>
        </div>
      )}

      {nextCursor && !loading && (
        <div className="py-4 text-center">
          <Button variant="outline" onClick={() => void load(true, cursor)}>
            Load more
          </Button>
        </div>
      )}
    </main>
  );
}
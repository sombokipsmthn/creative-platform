"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import Image from "next/image";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Pin,
  AlertCircle,
  Eye,
  ExternalLink,
  Trash2,
  Bell,
  Clock,
  RotateCcw,
  Check,
  Mail,
  Download,
  MessageSquare,
  FileText,
  Receipt,
  FolderKanban,
  GalleryHorizontalEnd,
  Users,
  Calendar,
  CalendarDots,
  Video,
  Image as ImageIcon,
  File,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ReminderPicker } from "@/components/admin/ReminderPicker";
import { cn } from "@/lib/utils";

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
  thumbnailUrl?: string | null;
  mediaType?: "image" | "video" | "document" | "analytics" | null;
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

const contextualIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  send_payment_reminder: Mail,
  view_download_activity: Download,
  review_selections: Check,
  review_feedback: MessageSquare,
  view_comment: MessageSquare,
  respond: Mail,
  retry_upload: RotateCcw,
  retry_processing: RotateCcw,
  view_signed_contract: FileText,
  view_contract: FileText,
  view_quotation: FileText,
  view_payment: Receipt,
  view_project: CalendarDots,
  view_task: CalendarDots,
  view_assignment: Users,
  review_approval: Check,
};

function getContextualIcon(actionName: string): React.ComponentType<{ className?: string }> | null {
  return contextualIcons[actionName] || null;
}

function getThumbnailUrl(item: ActivityItem): { url: string | null; mediaType: "image" | "video" | "document" | "analytics" | null; alt: string } {
  // Use explicit thumbnail if provided
  if (item.thumbnailUrl) {
    return {
      url: item.thumbnailUrl,
      mediaType: item.mediaType || "image",
      alt: item.title
    };
  }

  // Fallback based on module and event type
  switch (item.module) {
    case "galleries":
      if (item.eventType === "created" || item.eventType === "published" || item.eventType === "shared") {
        // Try to extract gallery ID from href or entityId
        return {
          url: `/api/public/galleries/media?key=galleries/${item.entityId}/cover.jpg`,
          mediaType: "image",
          alt: `Gallery: ${item.title}`
        };
      }
      if (item.eventType === "downloaded" || item.eventType === "client_favourites" || item.eventType === "client_selections") {
        return {
          url: `/api/public/galleries/media?key=galleries/${item.entityId}/cover.jpg`,
          mediaType: "image",
          alt: `Gallery: ${item.title}`
        };
      }
      if (item.eventType === "view") {
        return {
          url: `/api/public/galleries/media?key=galleries/${item.entityId}/cover.jpg`,
          mediaType: "image",
          alt: `Gallery: ${item.title}`
        };
      }
      break;

    case "media":
      if (item.eventType === "upload_completed" || item.eventType === "processing_completed") {
        return {
          url: `/api/public/galleries/media?key=galleries/${item.entityId}/thumbnail.jpg`,
          mediaType: item.eventType === "processing_completed" ? "video" : "image",
          alt: `Media: ${item.title}`
        };
      }
      break;

    case "projects":
      return {
        url: `/api/public/galleries/media?key=projects/${item.entityId}/cover.jpg`,
        mediaType: "image",
        alt: `Project: ${item.title}`
      };

    case "invoices":
      return {
        url: null,
        mediaType: "document",
        alt: `Invoice: ${item.title}`
      };

    case "quotes":
      return {
        url: null,
        mediaType: "document",
        alt: `Quotation: ${item.title}`
      };

    case "contracts":
      return {
        url: null,
        mediaType: "document",
        alt: `Contract: ${item.title}`
      };

    case "clients":
      return {
        url: null,
        mediaType: "document",
        alt: `Client: ${item.title}`
      };

    case "payments":
      return {
        url: null,
        mediaType: "document",
        alt: `Payment: ${item.title}`
      };

    case "analytics":
      return {
        url: null,
        mediaType: "analytics",
        alt: `Analytics: ${item.title}`
      };

    case "bookings":
      return {
        url: null,
        mediaType: "document",
        alt: `Booking: ${item.title}`
      };

    case "tasks":
      return {
        url: null,
        mediaType: "document",
        alt: `Task: ${item.title}`
      };

    case "team":
      return {
        url: null,
        mediaType: "document",
        alt: `Team: ${item.title}`
      };

    case "portfolio":
      return {
        url: null,
        mediaType: "analytics",
        alt: `Portfolio: ${item.title}`
      };
  }

  return { url: null, mediaType: null, alt: item.title };
}

function getFallbackIcon(item: ActivityItem): React.ComponentType<{ className?: string }> {
  switch (item.module) {
    case "galleries": return GalleryHorizontalEnd;
    case "projects": return CalendarDots;
    case "invoices": return FileText;
    case "quotes": return FileText;
    case "contracts": return FileText;
    case "clients": return Users;
    case "payments": return CalendarDots;
    case "media": return ImageIcon;
    case "analytics": return Activity;
    case "portfolio": return Activity;
    case "bookings": return Calendar;
    case "tasks": return CalendarDots;
    case "team": return Users;
    default: return Activity;
  }
}

function getDocumentIcon(item: ActivityItem): React.ComponentType<{ className?: string }> {
  switch (item.module) {
    case "invoices": return Receipt;
    case "quotes": return FileText;
    case "contracts": return FileText;
    case "clients": return Users;
    case "payments": return CalendarDots;
    case "projects": return CalendarDots;
    case "tasks": return CalendarDots;
    case "bookings": return Calendar;
    case "team": return Users;
    case "analytics": return Activity;
    case "portfolio": return Activity;
    default: return File;
  }
}

interface CarouselCardProps {
  item: ActivityItem;
  index: number;
  onMutate: (id: string, action: string, value?: string) => Promise<void>;
  onDismissUndo?: (id: string) => void;
  undoItem?: { id: string; item: ActivityItem } | null;
}

export function CarouselCard({ item, index, onMutate, onDismissUndo, undoItem }: CarouselCardProps) {
  const [showReminderPicker, setShowReminderPicker] = useState(false);
  const [isReminderMode, setIsReminderMode] = useState<'remind' | 'snooze'>('remind');
  const isGrouped = Boolean(item.groupCount && item.groupCount > 1);

  const { url: thumbnailUrl, mediaType, alt } = getThumbnailUrl(item);
  const FallbackIcon = getFallbackIcon(item);
  const DocumentIcon = getDocumentIcon(item);

  const handleReminderSet = useCallback(async (date: Date) => {
    const action = isReminderMode === 'remind' ? 'remind' : 'snooze';
    await onMutate(item.id, action, date.toISOString());
    setShowReminderPicker(false);
  }, [isReminderMode, item.id, onMutate]);

  const handleContextualAction = useCallback((action: { label: string; action?: string; href?: string }) => {
    if (action.href) {
      window.location.href = action.href;
    } else if (action.action) {
      onMutate(item.id, "contextual-action", action.action);
    }
  }, [item.id, onMutate]);

  // Don't render if hidden on mobile (though we won't use this in carousel)
  // if (mobile && index >= 3 && !isGrouped) return null;

  return (
    <>
      <div
        key={item.id}
        className={cn(
          "group relative flex-shrink-0",
          "w-[280px] sm:w-[300px] md:w-[320px]",
          isGrouped && "border border-border/50 rounded-xl"
        )}
        style={{
          minWidth: "280px",
          maxWidth: "320px",
          flexShrink: 0
        }}
      >
        <Link
          href={item.href}
          onClick={() => void onMutate(item.id, "read")}
          className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl overflow-hidden transition-shadow hover:shadow-md"
        >
          {/* Thumbnail Area - 16:10 aspect ratio */}
          <div className="relative aspect-[16/10] overflow-hidden bg-muted">
            {thumbnailUrl ? (
              mediaType === "video" ? (
                <>
                  <Image
                    src={thumbnailUrl}
                    alt={alt}
                    fill
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                    sizes="(max-width: 640px) 100vw, 300px"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="bg-white/90 text-black hover:bg-white"
                      aria-label="Play video"
                    >
                      <Video className="h-8 w-8" />
                    </Button>
                  </div>
                  {mediaType === "analytics" && (
                    <div className="absolute bottom-2 right-2 flex gap-1">
                      <span className="px-2 py-1 text-xs font-medium bg-primary/90 text-primary-foreground rounded-full">
                        Analytics
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <Image
                  src={thumbnailUrl}
                  alt={alt}
                  fill
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                  sizes="(max-width: 640px) 100vw, 300px"
                  loading="lazy"
                />
              )
            ) : (
              <div className="flex items-center justify-center h-full bg-muted/50">
                {mediaType === "analytics" ? (
                  <Activity className="h-12 w-12 text-muted-foreground/50" />
                ) : mediaType === "document" ? (
                  <DocumentIcon className="h-12 w-12 text-muted-foreground/50" />
                ) : (
                  <FallbackIcon className="h-12 w-12 text-muted-foreground/50" />
                )}
              </div>
            )}

            {/* Unread indicator */}
            {item.unread && (
              <span className="absolute top-2 left-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-medium">
                ●
              </span>
            )}

            {/* Pinned indicator */}
            {item.pinnedAt && (
              <span className="absolute top-2 right-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Pin className="h-3 w-3" />
              </span>
            )}

            {/* Attention indicator */}
            {item.attention && (
              <span className="absolute top-2 right-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <AlertCircle className="h-3 w-3" />
              </span>
            )}

            {/* Group badge */}
            {item.groupCount && item.groupCount > 1 && (
              <span className="absolute bottom-2 left-2 z-10 inline-flex items-center justify-center rounded-full bg-primary/90 text-primary-foreground text-[10px] font-medium px-2 py-0.5">
                {item.groupCount}
              </span>
            )}

            {/* Play indicator for video */}
            {mediaType === "video" && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                <Button
                  variant="ghost"
                  size="icon"
                  className="bg-white/90 text-black hover:bg-white"
                  aria-label="Play video"
                >
                  <Video className="h-8 w-8" />
                </Button>
              </div>
            )}
          </div>

          {/* Card Content */}
          <div className="p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className={cn(
                  "truncate text-sm font-medium",
                  item.unread && "font-semibold"
                )}>
                  {item.title}
                </p>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {item.description ?? moduleLabels[item.module] ?? item.module} · {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                </p>
              </div>
              {item.pinnedAt && (
                <Pin className="h-4 w-4 shrink-0 text-muted-foreground" aria-label="Pinned" />
              )}
            </div>
          </div>
        </Link>

        {/* Actions Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Actions for ${item.title}`}
              className="absolute top-2 right-2 z-10 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity"
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {item.groupCount && item.groupCount > 1 ? (
              <>
                <DropdownMenuItem onSelect={() => { /* toggle expanded */ }}>
                  Expand group
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            ) : (
              <>
                <DropdownMenuItem onSelect={() => void onMutate(item.id, item.pinnedAt ? "unpin" : "pin")}>
                  {item.pinnedAt ? "Unpin" : "Pin"}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void onMutate(item.id, item.unread ? "read" : "unread")}>
                  Mark as {item.unread ? "read" : "unread"}
                </DropdownMenuItem>
              </>
            )}

            {/* Reminder section */}
            <DropdownMenuItem onSelect={() => { setIsReminderMode('remind'); setShowReminderPicker(true); }}>
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4" />
                <span>Remind me</span>
              </div>
            </DropdownMenuItem>

            {/* Snooze section */}
            <DropdownMenuItem onSelect={() => { setIsReminderMode('snooze'); setShowReminderPicker(true); }}>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4" />
                <span>Snooze</span>
              </div>
            </DropdownMenuItem>

            {/* Contextual actions */}
            {item.contextualActions && item.contextualActions.length > 0 && (
              <>
                <DropdownMenuSeparator />
                {item.contextualActions.map((action, idx) => (
                  <DropdownMenuItem
                    key={idx}
                    onSelect={() => handleContextualAction(action)}
                  >
                    <div className="flex items-center gap-2">
                      {action.action && getContextualIcon(action.action) && (
                        (() => {
                          const Icon = getContextualIcon(action.action);
                          return Icon ? <Icon className="h-4 w-4" /> : null;
                        })()
                      )}
                      {action.href && !action.action && (
                        <ExternalLink className="h-4 w-4" />
                      )}
                      <span>{action.label}</span>
                    </div>
                  </DropdownMenuItem>
                ))}
              </>
            )}

            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => void onMutate(item.id, "dismiss")}>
              <div className="flex items-center gap-2">
                <Trash2 className="h-4 w-4" />
                <span>Dismiss</span>
              </div>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Reminder Picker */}
        <ReminderPicker
          open={showReminderPicker}
          onOpenChange={setShowReminderPicker}
          onSetReminder={handleReminderSet}
          onSetSnooze={handleReminderSet}
          mode={isReminderMode}
        />
      </div>
    </>
  );
}

interface RecentActivityCarouselProps {
  items: ActivityItem[];
  loading?: boolean;
  error?: boolean;
  onMutate: (id: string, action: string, value?: string) => Promise<void>;
  onDismissUndo?: (id: string) => void;
  undoItem?: { id: string; item: ActivityItem } | null;
  onLoadMore?: () => void;
  hasMore?: boolean;
  onFilterChange?: (filter: string) => void;
  onModuleFilterChange?: (module: string | null) => void;
  filters?: string[];
  availableModules?: string[];
  currentFilter?: string;
  currentModuleFilter?: string | null;
}

export function RecentActivityCarousel({
  items,
  loading = false,
  error = false,
  onMutate,
  onDismissUndo,
  undoItem,
  onLoadMore,
  hasMore,
  onFilterChange,
  onModuleFilterChange,
  filters = [],
  availableModules = [],
  currentFilter = "all",
  currentModuleFilter = null,
}: RecentActivityCarouselProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [showReminderPicker, setShowReminderPicker] = useState(false);
  const [reminderTargetId, setReminderTargetId] = useState<string | null>(null);
  const [isReminderMode, setIsReminderMode] = useState<'remind' | 'snooze'>('remind');

  const handleReminderOpen = useCallback((id: string, mode: 'remind' | 'snooze') => {
    setReminderTargetId(id);
    setIsReminderMode(mode);
    setShowReminderPicker(true);
  }, []);

  const handleReminderSet = useCallback(async (date: Date) => {
    if (!reminderTargetId) return;
    const action = isReminderMode === 'remind' ? 'remind' : 'snooze';
    await onMutate(reminderTargetId, action, date.toISOString());
    setShowReminderPicker(false);
    setReminderTargetId(null);
  }, [isReminderMode, reminderTargetId, onMutate]);

  const scrollLeft = useCallback(() => {
    scrollContainerRef.current?.scrollBy({ left: -320, behavior: "smooth" });
  }, []);

  const scrollRight = useCallback(() => {
    scrollContainerRef.current?.scrollBy({ left: 320, behavior: "smooth" });
  }, []);

  const canScrollLeft = scrollContainerRef.current && scrollContainerRef.current.scrollLeft > 0;
  const canScrollRight = scrollContainerRef.current &&
    scrollContainerRef.current.scrollLeft < scrollContainerRef.current.scrollWidth - scrollContainerRef.current.clientWidth - 1;

  return (
    <section aria-labelledby="recent-activity-heading" className="mb-5 border-b border-border/70 pb-2">
      {/* Header */}
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <span id="recent-activity-heading" className="text-lg font-semibold tracking-tight">Recent</span>
          {items.some((item) => item.unread) && <span aria-label="Unread activity" className="h-2 w-2 rounded-full bg-primary" />}
        </div>

        <div className="flex items-center gap-1" role="group" aria-label="Recent activity filter">
          {(['all', 'attention', 'pinned'] as const).map((value) => (
            <Button
              key={value}
              type="button"
              variant={currentFilter === value ? 'secondary' : 'ghost'}
              size="sm"
              aria-pressed={currentFilter === value}
              onClick={() => onFilterChange?.(value)}
            >
              {value === 'all' ? 'All' : value === 'attention' ? 'Needs attention' : 'Pinned'}
            </Button>
          ))}

        {/* Navigation arrows for desktop */}
        <div className="hidden sm:flex items-center gap-1 ml-2">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={scrollLeft}
            disabled={!canScrollLeft}
            aria-label="Scroll left"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={scrollRight}
            disabled={!canScrollRight}
            aria-label="Scroll right"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <Button asChild type="button" variant="ghost" size="sm">
          <Link href="/admin/activity">View all activity</Link>
        </Button>
      </div>

      {/* Carousel */}
      <div className="relative">
        <div
          ref={scrollContainerRef}
          className="flex gap-3 overflow-x-auto scrollbar-hide pb-4 -mx-4 px-4"
          style={{
            scrollSnapType: "x mandatory",
            WebkitOverflowScrolling: "touch",
            scrollPadding: "0 16px"
          }}
          onScroll={() => {}}
        >
          {loading && (
            <div className="flex gap-3" style={{ minWidth: "280px" }}>
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex-shrink-0 w-[280px] sm:w-[300px] md:w-[320px] snap-start">
                  <div className="aspect-[16/10] bg-muted animate-pulse rounded-xl" />
                  <div className="p-3 space-y-2">
                    <div className="h-4 w-3/4 animate-pulse bg-muted rounded" />
                    <div className="h-3 w-1/2 animate-pulse bg-muted rounded" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loading && error && (
            <div className="flex items-center justify-center min-w-[280px] p-8 text-sm text-destructive">
              Could not load activity.
              <Button variant="ghost" size="sm" className="ml-2" onClick={() => window.location.reload()}>Retry</Button>
            </div>
          )}

          {!loading && !error && items.length === 0 && (
            <div className="flex items-center justify-center min-w-[280px] p-8 text-sm text-muted-foreground">
              No recent activity in this view.
            </div>
          )}

          {!loading && !error && items.length > 0 && (
            <div className="flex gap-3" role="list">
              {items.map((item, index) => (
                <CarouselCard
                  key={item.id}
                  item={item}
                  index={index}
                  onMutate={onMutate}
                  onDismissUndo={onDismissUndo}
                  undoItem={undoItem}
                />
              ))}
            </div>
          )}

          {!loading && !error && hasMore && onLoadMore && (
            <div className="flex-shrink-0 w-[280px] snap-start">
              <Button
                variant="outline"
                className="w-full h-full min-h-[200px] flex flex-col items-center justify-center gap-2"
                onClick={onLoadMore}
              >
                <ChevronRight className="h-6 w-6" />
                <span className="text-sm font-medium">Load more</span>
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Undo Toast */}
      {undoItem && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg border border-border bg-card p-4 shadow-lg animate-in slide-in-from-bottom-2" role="status">
          <span className="text-sm">Activity dismissed.</span>
          <Button type="button" variant="link" size="sm" onClick={() => { onMutate(undoItem.id, 'undo-dismiss'); onDismissUndo?.(undoItem.id); }}>
            Undo
          </Button>
        </div>
      )}

      {/* Reminder Picker */}
      <ReminderPicker
        open={showReminderPicker}
        onOpenChange={setShowReminderPicker}
        onSetReminder={async (date: Date) => {
          if (!reminderTargetId) return;
          const action = isReminderMode === 'remind' ? 'remind' : 'snooze';
          await onMutate(reminderTargetId, action, date.toISOString());
          setShowReminderPicker(false);
          setReminderTargetId(null);
        }}
        onSetSnooze={async (date: Date) => {
          if (!reminderTargetId) return;
          const action = isReminderMode === 'remind' ? 'remind' : 'snooze';
          await onMutate(reminderTargetId, action, date.toISOString());
          setShowReminderPicker(false);
          setReminderTargetId(null);
        }}
        mode={isReminderMode}
      />
    </section>
  );
}

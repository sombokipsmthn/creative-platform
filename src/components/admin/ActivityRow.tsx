"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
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
  ChevronLeft,
  X,
  Clock,
  Bell,
  Eye,
  MoreHorizontal,
  Check,
  Archive,
  Mail,
  Download,
  MessageSquare,
  AlertCircle,
  ExternalLink,
  Trash2,
  RotateCcw,
  Plus,
  Calendar,
  BellMinus,
  BellPlus
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { ReminderPicker } from "@/components/admin/ReminderPicker";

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
  bookings: Calendar,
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

interface ActivityRowProps {
  item: ActivityItem;
  index: number;
  mobile?: boolean;
  onMutate: (id: string, action: string, value?: string) => Promise<void>;
  onDismissUndo?: (id: string) => void;
  undoItem?: { id: string; item: ActivityItem } | null;
}

export function ActivityRow({ item, index, mobile = false, onMutate, onDismissUndo, undoItem }: ActivityRowProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showReminderPicker, setShowReminderPicker] = useState(false);
  const [isReminderMode, setIsReminderMode] = useState<'remind' | 'snooze'>('remind');
  const isGrouped = Boolean(item.groupCount && item.groupCount > 1);

  const Icon = icons[item.module] ?? Activity;

  const handleReminderSet = async (date: Date) => {
    const action = isReminderMode === 'remind' ? 'remind' : 'snooze';
    await onMutate(item.id, action, date.toISOString());
    setShowReminderPicker(false);
  };

  if (mobile && index >= 3 && !isGrouped) {
    return null;
  }

  return (
    <>
      <li className={`group min-h-12 items-center gap-2 py-2 ${isGrouped ? "bg-muted/30 rounded-lg mx-2 my-1" : ""}`}>
        <Link
          href={item.href}
          onClick={() => void onMutate(item.id, "read")}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {isGrouped && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsExpanded(!isExpanded);
              }}
              className="shrink-0"
              aria-label={isExpanded ? "Collapse group" : "Expand group"}
            >
              {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </Button>
          )}
          <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className={`block truncate text-sm ${item.unread ? "font-semibold" : "font-medium"}`}>
              {item.title}
              {isGrouped && <span className="ml-2 inline-flex items-center justify-center rounded-full bg-primary/10 text-primary text-[10px] font-medium px-1.5 py-0.5">{item.groupCount}</span>}
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              {item.description ?? moduleLabels[item.module] ?? item.module} · {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
            </span>
          </span>
          {item.unread && <span aria-label="Unread" className="h-2 w-2 shrink-0 rounded-full bg-primary" />}
          {item.pinnedAt && <Pin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="Pinned" />}
          {item.attention && <AlertCircle className="h-3.5 w-3.5 shrink-0 text-destructive" aria-label="Needs attention" />}
        </Link>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Actions for ${item.title}`}
              className="shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {isGrouped ? (
              <>
                <DropdownMenuItem onSelect={() => setIsExpanded(!isExpanded)}>
                  {isExpanded ? "Collapse group" : "Expand group"}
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
                    onSelect={() => {
                      if (action.href) {
                        window.location.href = action.href;
                      } else if (action.action) {
                        onMutate(item.id, "contextual-action", action.action);
                      }
                    }}
                  >
                    <div className="flex items-center gap-2">
                      {action.action === "send_payment_reminder" && <Mail className="h-4 w-4" />}
                      {action.action === "view_download_activity" && <Download className="h-4 w-4" />}
                      {action.action === "review_selections" && <Check className="h-4 w-4" />}
                      {action.action === "review_feedback" && <MessageSquare className="h-4 w-4" />}
                      {action.action === "view_comment" && <MessageSquare className="h-4 w-4" />}
                      {action.action === "respond" && <Mail className="h-4 w-4" />}
                      {action.action === "retry_upload" && <RotateCcw className="h-4 w-4" />}
                      {action.action === "retry_processing" && <RotateCcw className="h-4 w-4" />}
                      {action.action === "view_signed_contract" && <FileText className="h-4 w-4" />}
                      {action.action === "view_contract" && <FileText className="h-4 w-4" />}
                      {action.action === "view_quotation" && <FileText className="h-4 w-4" />}
                      {action.action === "view_payment" && <Receipt className="h-4 w-4" />}
                      {action.action === "view_project" && <FolderKanban className="h-4 w-4" />}
                      {action.action === "view_task" && <FolderKanban className="h-4 w-4" />}
                      {action.action === "view_assignment" && <Users className="h-4 w-4" />}
                      {action.action === "review_approval" && <Check className="h-4 w-4" />}
                      {action.href && !action.action && <ExternalLink className="h-4 w-4" />}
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
      </li>

      {/* Expanded group items */}
      {isGrouped && item.groupItems && (
        <div className="ml-10 border-l border-border/50 pl-2 py-1 space-y-1">
          {item.groupItems.map((groupItem, groupIndex) => (
            <ActivityRow
              key={groupItem.id}
              item={groupItem}
              index={groupIndex}
              mobile={mobile}
              onMutate={onMutate}
              onDismissUndo={onDismissUndo}
              undoItem={undoItem}
            />
          ))}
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
    </>
  );
}
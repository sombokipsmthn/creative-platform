export type ActivityModule =
  | "clients"
  | "projects"
  | "galleries"
  | "quotes"
  | "invoices"
  | "payments"
  | "contracts"
  | "media"
  | "portfolio"
  | "bookings"
  | "tasks"
  | "team"
  | "analytics";

export type ActivityActorType = "user" | "client" | "system" | "analytics";

export interface ActivityDefinition {
  module: ActivityModule;
  eventType: string;
  label: string;
  href: (entityId: string) => string;
  basePriority: number;
  attention?: boolean;
  groupable?: boolean;
  contextualActions?: string[];
  actorTypes?: ActivityActorType[];
}

const definitions: ActivityDefinition[] = [
  // ========== CLIENTS ==========
  {
    module: "clients",
    eventType: "created",
    label: "New client",
    href: (id) => `/admin/clients/${id}`,
    basePriority: 2,
    groupable: false,
    actorTypes: ["user"],
  },
  {
    module: "clients",
    eventType: "enquiry_received",
    label: "New enquiry",
    href: (id) => `/admin/clients/${id}?tab=enquiries`,
    basePriority: 4,
    attention: true,
    groupable: false,
    contextualActions: ["respond"],
    actorTypes: ["client", "user"],
  },
  {
    module: "clients",
    eventType: "feedback_received",
    label: "Client feedback received",
    href: (id) => `/admin/clients/${id}?tab=feedback`,
    basePriority: 4,
    attention: true,
    groupable: false,
    contextualActions: ["review_feedback"],
    actorTypes: ["client"],
  },
  {
    module: "clients",
    eventType: "updated",
    label: "Client updated",
    href: (id) => `/admin/clients/${id}`,
    basePriority: 1,
    groupable: false,
    actorTypes: ["user"],
  },

  // ========== PROJECTS ==========
  {
    module: "projects",
    eventType: "created",
    label: "Project created",
    href: (id) => `/admin/projects/${id}`,
    basePriority: 3,
    groupable: false,
    actorTypes: ["user"],
  },
  {
    module: "projects",
    eventType: "updated",
    label: "Project updated",
    href: (id) => `/admin/projects/${id}`,
    basePriority: 1,
    groupable: false,
    actorTypes: ["user"],
  },
  {
    module: "projects",
    eventType: "completed",
    label: "Project completed",
    href: (id) => `/admin/projects/${id}`,
    basePriority: 4,
    attention: false,
    groupable: false,
    actorTypes: ["user"],
  },
  {
    module: "projects",
    eventType: "deadline_approaching",
    label: "Project deadline approaching",
    href: (id) => `/admin/projects/${id}`,
    basePriority: 5,
    attention: true,
    groupable: false,
    contextualActions: ["view_project"],
    actorTypes: ["system"],
  },

  // ========== GALLERIES ==========
  {
    module: "galleries",
    eventType: "created",
    label: "Gallery created",
    href: (id) => `/admin/galleries/${id}`,
    basePriority: 3,
    groupable: false,
    actorTypes: ["user"],
  },
  {
    module: "galleries",
    eventType: "updated",
    label: "Gallery updated",
    href: (id) => `/admin/galleries/${id}`,
    basePriority: 1,
    groupable: false,
    actorTypes: ["user"],
  },
  {
    module: "galleries",
    eventType: "published",
    label: "Gallery published",
    href: (id) => `/admin/galleries/${id}`,
    basePriority: 3,
    groupable: false,
    actorTypes: ["user"],
  },
  {
    module: "galleries",
    eventType: "shared",
    label: "Gallery shared with client",
    href: (id) => `/admin/galleries/${id}`,
    basePriority: 3,
    groupable: false,
    actorTypes: ["user"],
  },
  {
    module: "galleries",
    eventType: "downloaded",
    label: "Gallery downloaded",
    href: (id) => `/admin/galleries/${id}?tab=activity`,
    basePriority: 4,
    groupable: true,
    contextualActions: ["view_download_activity"],
    actorTypes: ["client"],
  },
  {
    module: "galleries",
    eventType: "client_favourites",
    label: "Client selected favourites",
    href: (id) => `/admin/galleries/${id}?tab=selections`,
    basePriority: 4,
    attention: true,
    groupable: true,
    contextualActions: ["review_selections"],
    actorTypes: ["client"],
  },
  {
    module: "galleries",
    eventType: "client_selections",
    label: "Client made selections",
    href: (id) => `/admin/galleries/${id}?tab=selections`,
    basePriority: 4,
    attention: true,
    groupable: true,
    contextualActions: ["review_selections"],
    actorTypes: ["client"],
  },
  {
    module: "galleries",
    eventType: "comment",
    label: "New gallery comment",
    href: (id) => `/admin/galleries/${id}?tab=comments`,
    basePriority: 3,
    groupable: true,
    contextualActions: ["view_comment"],
    actorTypes: ["client"],
  },
  {
    module: "galleries",
    eventType: "view",
    label: "Gallery viewed",
    href: (id) => `/admin/galleries/${id}?tab=activity`,
    basePriority: 1,
    groupable: true,
    actorTypes: ["client"],
  },

  // ========== MEDIA ==========
  {
    module: "media",
    eventType: "upload_completed",
    label: "Upload completed",
    href: (id) => `/admin/galleries/${id}?tab=media`,
    basePriority: 3,
    groupable: true,
    actorTypes: ["user", "system"],
  },
  {
    module: "media",
    eventType: "upload_failed",
    label: "Upload failed",
    href: (id) => `/admin/galleries/${id}?tab=media`,
    basePriority: 4,
    attention: true,
    groupable: false,
    contextualActions: ["retry_upload"],
    actorTypes: ["system"],
  },
  {
    module: "media",
    eventType: "processing_completed",
    label: "Video processing completed",
    href: (id) => `/admin/galleries/${id}?tab=media`,
    basePriority: 3,
    groupable: true,
    actorTypes: ["system"],
  },
  {
    module: "media",
    eventType: "processing_failed",
    label: "Video processing failed",
    href: (id) => `/admin/galleries/${id}?tab=media`,
    basePriority: 4,
    attention: true,
    groupable: false,
    contextualActions: ["retry_processing"],
    actorTypes: ["system"],
  },

  // ========== QUOTES ==========
  {
    module: "quotes",
    eventType: "created",
    label: "Quotation created",
    href: (id) => `/admin/quotes/${id}`,
    basePriority: 3,
    groupable: false,
    actorTypes: ["user"],
  },
  {
    module: "quotes",
    eventType: "sent",
    label: "Quotation sent to client",
    href: (id) => `/admin/quotes/${id}`,
    basePriority: 4,
    attention: false,
    groupable: false,
    actorTypes: ["user"],
  },
  {
    module: "quotes",
    eventType: "viewed",
    label: "Quotation viewed by client",
    href: (id) => `/admin/quotes/${id}`,
    basePriority: 2,
    groupable: true,
    actorTypes: ["client"],
  },
  {
    module: "quotes",
    eventType: "accepted",
    label: "Quotation accepted",
    href: (id) => `/admin/quotes/${id}`,
    basePriority: 5,
    attention: true,
    groupable: false,
    contextualActions: ["view_quotation"],
    actorTypes: ["client"],
  },
  {
    module: "quotes",
    eventType: "declined",
    label: "Quotation declined",
    href: (id) => `/admin/quotes/${id}`,
    basePriority: 3,
    attention: true,
    groupable: false,
    contextualActions: ["view_quotation"],
    actorTypes: ["client"],
  },
  {
    module: "quotes",
    eventType: "revision_requested",
    label: "Revision requested",
    href: (id) => `/admin/quotes/${id}`,
    basePriority: 4,
    attention: true,
    groupable: false,
    contextualActions: ["review_feedback"],
    actorTypes: ["client"],
  },

  // ========== INVOICES ==========
  {
    module: "invoices",
    eventType: "created",
    label: "Invoice created",
    href: (id) => `/admin/invoices/${id}`,
    basePriority: 4,
    groupable: false,
    actorTypes: ["user"],
  },
  {
    module: "invoices",
    eventType: "sent",
    label: "Invoice sent to client",
    href: (id) => `/admin/invoices/${id}`,
    basePriority: 4,
    groupable: false,
    actorTypes: ["user"],
  },
  {
    module: "invoices",
    eventType: "viewed",
    label: "Invoice viewed by client",
    href: (id) => `/admin/invoices/${id}`,
    basePriority: 2,
    groupable: true,
    actorTypes: ["client"],
  },
  {
    module: "invoices",
    eventType: "paid",
    label: "Invoice paid",
    href: (id) => `/admin/invoices/${id}`,
    basePriority: 5,
    attention: false,
    groupable: false,
    contextualActions: ["view_payment"],
    actorTypes: ["client", "user"],
  },
  {
    module: "invoices",
    eventType: "overdue",
    label: "Invoice overdue",
    href: (id) => `/admin/invoices/${id}`,
    basePriority: 5,
    attention: true,
    groupable: false,
    contextualActions: ["send_payment_reminder"],
    actorTypes: ["system"],
  },

  // ========== PAYMENTS ==========
  {
    module: "payments",
    eventType: "received",
    label: "Payment received",
    href: (id) => `/admin/payments?search=${encodeURIComponent(id)}`,
    basePriority: 5,
    groupable: false,
    contextualActions: ["view_payment"],
    actorTypes: ["client", "user"],
  },
  {
    module: "payments",
    eventType: "recorded",
    label: "Payment recorded",
    href: (id) => `/admin/payments?search=${encodeURIComponent(id)}`,
    basePriority: 4,
    groupable: false,
    actorTypes: ["user"],
  },
  {
    module: "payments",
    eventType: "failed",
    label: "Payment failed",
    href: (id) => `/admin/payments?search=${encodeURIComponent(id)}`,
    basePriority: 4,
    attention: true,
    groupable: false,
    contextualActions: ["view_payment"],
    actorTypes: ["system", "client"],
  },
  {
    module: "payments",
    eventType: "refunded",
    label: "Payment refunded",
    href: (id) => `/admin/payments?search=${encodeURIComponent(id)}`,
    basePriority: 4,
    attention: true,
    groupable: false,
    contextualActions: ["view_payment"],
    actorTypes: ["user"],
  },

  // ========== CONTRACTS ==========
  {
    module: "contracts",
    eventType: "created",
    label: "Contract created",
    href: (id) => `/admin/contracts/${id}`,
    basePriority: 4,
    groupable: false,
    actorTypes: ["user"],
  },
  {
    module: "contracts",
    eventType: "sent",
    label: "Contract sent to client",
    href: (id) => `/admin/contracts/${id}`,
    basePriority: 4,
    groupable: false,
    actorTypes: ["user"],
  },
  {
    module: "contracts",
    eventType: "viewed",
    label: "Contract viewed by client",
    href: (id) => `/admin/contracts/${id}`,
    basePriority: 2,
    groupable: true,
    actorTypes: ["client"],
  },
  {
    module: "contracts",
    eventType: "signed",
    label: "Contract signed",
    href: (id) => `/admin/contracts/${id}`,
    basePriority: 5,
    attention: false,
    groupable: false,
    contextualActions: ["view_signed_contract"],
    actorTypes: ["client"],
  },
  {
    module: "contracts",
    eventType: "declined",
    label: "Contract declined",
    href: (id) => `/admin/contracts/${id}`,
    basePriority: 4,
    attention: true,
    groupable: false,
    contextualActions: ["view_contract"],
    actorTypes: ["client"],
  },

  // ========== PORTFOLIO ==========
  {
    module: "portfolio",
    eventType: "visitor_milestone",
    label: "Portfolio visitor milestone",
    href: (id) => `/admin/portfolio?tab=analytics`,
    basePriority: 3,
    groupable: false,
    actorTypes: ["analytics"],
  },
  {
    module: "portfolio",
    eventType: "engagement_summary",
    label: "Portfolio engagement summary",
    href: (id) => `/admin/portfolio?tab=analytics`,
    basePriority: 2,
    groupable: false,
    actorTypes: ["analytics"],
  },
  {
    module: "portfolio",
    eventType: "enquiry_received",
    label: "Portfolio enquiry received",
    href: (id) => `/admin/portfolio?tab=enquiries`,
    basePriority: 4,
    attention: true,
    groupable: false,
    contextualActions: ["respond"],
    actorTypes: ["client"],
  },

  // ========== BOOKINGS ==========
  {
    module: "bookings",
    eventType: "created",
    label: "Booking created",
    href: (id) => `/admin/calendar?event=${id}`,
    basePriority: 3,
    groupable: false,
    actorTypes: ["user", "client"],
  },
  {
    module: "bookings",
    eventType: "confirmed",
    label: "Booking confirmed",
    href: (id) => `/admin/calendar?event=${id}`,
    basePriority: 3,
    groupable: false,
    actorTypes: ["user", "client"],
  },
  {
    module: "bookings",
    eventType: "cancelled",
    label: "Booking cancelled",
    href: (id) => `/admin/calendar?event=${id}`,
    basePriority: 3,
    attention: true,
    groupable: false,
    actorTypes: ["user", "client"],
  },
  {
    module: "bookings",
    eventType: "rescheduled",
    label: "Booking rescheduled",
    href: (id) => `/admin/calendar?event=${id}`,
    basePriority: 3,
    attention: true,
    groupable: false,
    actorTypes: ["user", "client"],
  },

  // ========== TASKS ==========
  {
    module: "tasks",
    eventType: "assigned",
    label: "Task assigned",
    href: (id) => `/admin/projects/${id}?tab=tasks`,
    basePriority: 3,
    groupable: false,
    actorTypes: ["user"],
  },
  {
    module: "tasks",
    eventType: "completed",
    label: "Task completed",
    href: (id) => `/admin/projects/${id}?tab=tasks`,
    basePriority: 3,
    groupable: false,
    actorTypes: ["user"],
  },
  {
    module: "tasks",
    eventType: "deadline_approaching",
    label: "Task deadline approaching",
    href: (id) => `/admin/projects/${id}?tab=tasks`,
    basePriority: 4,
    attention: true,
    groupable: false,
    contextualActions: ["view_task"],
    actorTypes: ["system"],
  },

  // ========== TEAM ==========
  {
    module: "team",
    eventType: "mention",
    label: "Mentioned in comment",
    href: (id) => `/admin/activity?search=${encodeURIComponent(id)}`,
    basePriority: 3,
    groupable: false,
    actorTypes: ["user"],
  },
  {
    module: "team",
    eventType: "assignment",
    label: "New assignment",
    href: (id) => `/admin/activity?search=${encodeURIComponent(id)}`,
    basePriority: 4,
    attention: true,
    groupable: false,
    contextualActions: ["view_assignment"],
    actorTypes: ["user"],
  },
  {
    module: "team",
    eventType: "approval_request",
    label: "Approval requested",
    href: (id) => `/admin/activity?search=${encodeURIComponent(id)}`,
    basePriority: 4,
    attention: true,
    groupable: false,
    contextualActions: ["review_approval"],
    actorTypes: ["user"],
  },

  // ========== ANALYTICS ==========
  {
    module: "analytics",
    eventType: "portfolio_weekly",
    label: "Weekly portfolio summary",
    href: (id) => `/admin/portfolio?tab=analytics`,
    basePriority: 2,
    groupable: false,
    actorTypes: ["analytics"],
  },
  {
    module: "analytics",
    eventType: "portfolio_monthly",
    label: "Monthly portfolio summary",
    href: (id) => `/admin/portfolio?tab=analytics`,
    basePriority: 2,
    groupable: false,
    actorTypes: ["analytics"],
  },
  {
    module: "analytics",
    eventType: "gallery_engagement",
    label: "Gallery engagement summary",
    href: (id) => `/admin/galleries/${id}?tab=analytics`,
    basePriority: 2,
    groupable: false,
    actorTypes: ["analytics"],
  },
  {
    module: "analytics",
    eventType: "client_activity_summary",
    label: "Client activity summary",
    href: (id) => `/admin/clients?tab=activity`,
    basePriority: 2,
    groupable: false,
    actorTypes: ["analytics"],
  },
];

export const activityRegistry = new Map(
  definitions.map((definition) => [`${definition.module}:${definition.eventType}`, definition]),
);

export function resolveActivity(module: string, eventType: string) {
  return activityRegistry.get(`${module}:${eventType}`);
}

export function scoreActivity(item: {
  createdAt: Date | string;
  basePriority: number;
  pinnedAt?: Date | string | null;
  reminderAt?: Date | string | null;
  unread?: boolean;
  attention?: boolean;
}, now = new Date()) {
  const ageHours = Math.max(0, (now.getTime() - new Date(item.createdAt).getTime()) / 3_600_000);
  const recency = Math.max(0, 24 - Math.floor(ageHours / 6));
  const reminderDue = item.reminderAt ? new Date(item.reminderAt).getTime() <= now.getTime() : false;
  return (item.pinnedAt ? 1000 : 0) + (reminderDue ? 800 : 0) + (item.attention ? 300 : 0) + (item.unread ? 40 : 0) + item.basePriority * 10 + recency;
}

export function groupableEvents<T extends { module: string; eventType: string; id: string; actorId?: string | null; createdAt: Date | string }>(items: T[], windowMs = 10 * 60_000) {
  const ordered = [...items].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const groups: T[][] = [];
  for (const item of ordered) {
    const group = groups.find((candidate) => {
      const first = candidate[0];
      return first.module === item.module && first.eventType === item.eventType && first.id === item.id && (first.actorId ?? null) === (item.actorId ?? null) && Math.abs(new Date(first.createdAt).getTime() - new Date(item.createdAt).getTime()) <= windowMs && !["payments", "invoices"].includes(item.module);
    });
    if (group) group.push(item);
    else groups.push([item]);
  }
  return groups;
}

export const activityFilters = [
  { id: "galleries", label: "Galleries", module: "galleries" },
  { id: "projects", label: "Projects", module: "projects" },
  { id: "clients", label: "Clients", module: "clients" },
  { id: "quotations", label: "Quotations", module: "quotes" },
  { id: "invoices", label: "Invoices", module: "invoices" },
  { id: "payments", label: "Payments", module: "payments" },
  { id: "contracts", label: "Contracts", module: "contracts" },
  { id: "media", label: "Media", module: "media" },
  { id: "portfolio", label: "Portfolio", module: "portfolio" },
  { id: "bookings", label: "Bookings", module: "bookings" },
  { id: "tasks", label: "Tasks", module: "tasks" },
  { id: "team", label: "Team", module: "team" },
  { id: "analytics", label: "Analytics", module: "analytics" },
] as const;

// Contextual actions mapping
export const contextualActions: Record<string, Array<{ label: string; action?: string; href?: string }>> = {
  "quotes:feedback_received": [{ label: "Review feedback", href: "/admin/quotes/{{entityId}}?tab=feedback" }],
  "quotes:accepted": [{ label: "View quotation", href: "/admin/quotes/{{entityId}}" }],
  "quotes:declined": [{ label: "View quotation", href: "/admin/quotes/{{entityId}}" }],
  "quotes:revision_requested": [{ label: "Review feedback", href: "/admin/quotes/{{entityId}}?tab=feedback" }],
  "invoices:overdue": [{ label: "Send payment reminder", action: "send_payment_reminder" }],
  "invoices:paid": [{ label: "View payment", href: "/admin/invoices/{{entityId}}?tab=payments" }],
  "contracts:signed": [{ label: "View signed contract", href: "/admin/contracts/{{entityId}}" }],
  "contracts:declined": [{ label: "View contract", href: "/admin/contracts/{{entityId}}" }],
  "contracts:viewed": [{ label: "View contract", href: "/admin/contracts/{{entityId}}" }],
  "galleries:downloaded": [{ label: "View download activity", href: "/admin/galleries/{{entityId}}?tab=activity" }],
  "galleries:client_favourites": [{ label: "Review selections", href: "/admin/galleries/{{entityId}}?tab=selections" }],
  "galleries:client_selections": [{ label: "Review selections", href: "/admin/galleries/{{entityId}}?tab=selections" }],
  "galleries:comment": [{ label: "View comment", href: "/admin/galleries/{{entityId}}?tab=comments" }],
  "clients:enquiry_received": [{ label: "Respond", href: "/admin/clients/{{entityId}}?tab=enquiries" }],
  "clients:feedback_received": [{ label: "Review feedback", href: "/admin/clients/{{entityId}}?tab=feedback" }],
  "payments:failed": [{ label: "View payment", href: "/admin/payments?search={{entityId}}" }],
  "media:upload_failed": [{ label: "Retry upload", action: "retry_upload" }],
  "media:processing_failed": [{ label: "Retry processing", action: "retry_processing" }],
  "portfolio:enquiry_received": [{ label: "Respond", href: "/admin/portfolio?tab=enquiries" }],
  "tasks:deadline_approaching": [{ label: "View task", href: "/admin/projects/{{entityId}}?tab=tasks" }],
  "projects:deadline_approaching": [{ label: "View project", href: "/admin/projects/{{entityId}}" }],
  "bookings:cancelled": [{ label: "View booking", href: "/admin/calendar?event={{entityId}}" }],
  "bookings:rescheduled": [{ label: "View booking", href: "/admin/calendar?event={{entityId}}" }],
  "team:assignment": [{ label: "View assignment", href: "/admin/activity?search={{entityId}}" }],
  "team:approval_request": [{ label: "Review approval", href: "/admin/activity?search={{entityId}}" }],
};

// Helper to resolve contextual actions for an event
export function getContextualActions(module: string, eventType: string, entityId: string) {
  const key = `${module}:${eventType}`;
  const actions = contextualActions[key];
  if (!actions) return [];
  return actions.map((action) => ({
    ...action,
    href: action.href?.replace("{{entityId}}", entityId),
  }));
}
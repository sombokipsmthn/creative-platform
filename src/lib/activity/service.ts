import { and, desc, eq, ilike, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { activityEvents, activityUserState, activityReminders, recentAccess, clients, projects, galleries, quotes, invoices, contracts, creatorPortfolios, users } from "@/db/schema";
import { activityFilters, resolveActivity, scoreActivity, groupableEvents, getContextualActions } from "@/lib/activity/registry";

const entityTables = {
  clients: "clients",
  projects: "projects",
  galleries: "galleries",
  quotes: "quotes",
  invoices: "invoices",
  payments: "payments",
  contracts: "contracts",
  media: "galleries",
  portfolio: "creator_portfolios",
  bookings: "studio_events",
  tasks: "projects",
  team: "users",
  analytics: "activity_events",
} as const;

type Module = keyof typeof entityTables;

export interface FeedItem {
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
  score: number;
  attention: boolean;
  actorType: string;
  contextualActions: Array<{ label: string; action?: string; href?: string }>;
  thumbnailUrl?: string | null;
  mediaType?: "image" | "video" | "document" | "analytics" | null;
}

export interface GroupedFeedItem extends FeedItem {
  groupCount: number;
  groupItems: FeedItem[];
}

export async function publishActivity(input: {
  creatorId: string;
  actorId?: string | null;
  actorType?: "user" | "client" | "system" | "analytics";
  module: Module;
  eventType: string;
  entityType: string;
  entityId: string;
  title: string;
  description?: string | null;
  href: string;
  metadata?: Record<string, unknown>;
  idempotencyKey?: string;
  createdAt?: Date;
  groupingKey?: string;
  attention?: boolean;
}) {
  if (!resolveActivity(input.module, input.eventType)) return null;
  try {
    const [event] = await db.insert(activityEvents).values({
      creatorId: input.creatorId,
      actorId: input.actorId ?? input.creatorId,
      actorType: input.actorType ?? "user",
      module: input.module,
      eventType: input.eventType,
      entityType: input.entityType,
      entityId: input.entityId,
      title: input.title.slice(0, 240),
      description: input.description?.slice(0, 500) ?? null,
      href: input.href,
      metadata: input.metadata ?? {},
      idempotencyKey: input.idempotencyKey ?? `${input.creatorId}:${input.module}:${input.eventType}:${input.entityId}`,
      groupingKey: input.groupingKey,
      attention: input.attention ?? false,
      createdAt: input.createdAt ?? new Date(),
    }).onConflictDoNothing({ target: activityEvents.idempotencyKey }).returning();
    return event ?? null;
  } catch (error) {
    console.error("Activity event was not published after its business operation succeeded.", error);
    return null;
  }
}

function encodeCursor(date: Date, id: string) {
  return Buffer.from(`${date.toISOString()}|${id}`).toString("base64url");
}

function decodeCursor(cursor: string | null) {
  if (!cursor) return null;
  try {
    const [date, id] = Buffer.from(cursor, "base64url").toString().split("|");
    const parsed = new Date(date);
    return Number.isFinite(parsed.getTime()) && id ? { date: parsed, id } : null;
  } catch {
    return null;
  }
}

export async function getActivityFeed(userId: string, params: URLSearchParams) {
  const limit = Math.min(50, Math.max(1, Number(params.get("limit") ?? 20) || 20));
  const filter = params.get("filter") ?? "all";
  const moduleFilter = params.get("module");
  const cursor = decodeCursor(params.get("cursor"));
  const now = new Date();
  const includeGrouped = params.get("grouped") === "true";
  const conditions = [eq(activityEvents.creatorId, userId)];
  if (moduleFilter && moduleFilter in entityTables) conditions.push(eq(activityEvents.module, moduleFilter));
  if (filter === "attention") conditions.push(eq(activityEvents.attention, true));
  if (params.get("search")) {
    const term = `%${params.get("search")!.trim().slice(0, 100)}%`;
    conditions.push(or(ilike(activityEvents.title, term), ilike(activityEvents.description, term))!);
  }
  if (cursor) conditions.push(or(lt(activityEvents.createdAt, cursor.date), and(eq(activityEvents.createdAt, cursor.date), lt(activityEvents.id, cursor.id)))!);
  const includeDismissed = params.get("includeDismissed") === "true";
  if (!includeDismissed) {
    conditions.push(or(isNull(activityUserState.id), and(eq(activityUserState.userId, userId), isNull(activityUserState.dismissedAt), or(isNull(activityUserState.snoozedUntil), lt(activityUserState.snoozedUntil, now))))!);
  }
  if (filter === "pinned") conditions.push(and(eq(activityUserState.userId, userId), isNotNull(activityUserState.pinnedAt))!);
  const rowsFromDb = await db.select({ event: activityEvents, state: activityUserState })
    .from(activityEvents)
    .leftJoin(activityUserState, and(eq(activityUserState.userId, userId), eq(activityUserState.eventId, activityEvents.id)))
    .where(and(...conditions))
    .orderBy(
      sql`CASE WHEN ${activityUserState.pinnedAt} IS NOT NULL THEN 1 ELSE 0 END DESC`,
      sql`CASE WHEN ${activityUserState.reminderAt} IS NOT NULL AND ${activityUserState.reminderAt} <= ${now} THEN 1 ELSE 0 END DESC`,
      desc(activityEvents.attention),
      desc(activityEvents.createdAt),
      desc(activityEvents.id),
    )
    .limit(limit + 1);
  const page = rowsFromDb.slice(0, limit);
  const items: FeedItem[] = page.map(({ event, state }) => {
    const definition = resolveActivity(event.module, event.eventType);
    const contextualActions = getContextualActions(event.module, event.eventType, event.entityId);

    // Determine thumbnail URL and media type based on module and event type
    let thumbnailUrl: string | null = null;
    let mediaType: "image" | "video" | "document" | "analytics" | null = null;

    switch (event.module) {
      case "galleries":
        // For galleries, use the cover photo
        thumbnailUrl = `/api/public/galleries/media?key=galleries/${event.entityId}/cover.jpg`;
        mediaType = "image";
        break;
      case "media":
        if (event.eventType === "upload_completed" || event.eventType === "processing_completed") {
          thumbnailUrl = `/api/public/galleries/media?key=galleries/${event.entityId}/thumbnail.jpg`;
          mediaType = event.eventType === "processing_completed" ? "video" : "image";
        }
        break;
      case "projects":
        thumbnailUrl = `/api/public/galleries/media?key=projects/${event.entityId}/cover.jpg`;
        mediaType = "image";
        break;
      case "analytics":
        mediaType = "analytics";
        break;
      case "invoices":
      case "quotes":
      case "contracts":
      case "clients":
      case "payments":
      case "bookings":
      case "tasks":
      case "team":
      case "portfolio":
        mediaType = "document";
        break;
      case "projects":
        mediaType = "image";
        break;
      default:
        mediaType = "document";
    }

    return {
      id: event.id,
      module: event.module,
      eventType: event.eventType,
      title: event.title,
      description: event.description,
      href: event.href || definition?.href(event.entityId) || "/admin",
      createdAt: event.createdAt.toISOString(),
      unread: !state?.readAt,
      pinnedAt: state?.pinnedAt?.toISOString() ?? null,
      reminderAt: state?.reminderAt?.toISOString() ?? null,
      score: scoreActivity({ createdAt: event.createdAt, basePriority: definition?.basePriority ?? 1, pinnedAt: state?.pinnedAt, reminderAt: state?.reminderAt, unread: !state?.readAt, attention: event.attention }, now),
      attention: event.attention,
      actorType: event.actorType,
      contextualActions,
      thumbnailUrl,
      mediaType,
    };
  });

  // Apply grouping if requested
  let groupedItems: FeedItem[] = items;
  if (includeGrouped && items.length > 0) {
    // Group items by module, eventType, entityId, and actor (time window)
    const groups = groupableEvents(items);

    // Transform groups into grouped feed items
    const groupedFeedItems: GroupedFeedItem[] = groups
      .filter(group => group.length > 1)
      .map(group => {
        const first = group[0];
        const definition = resolveActivity(first.module, first.eventType);
        const contextualActions = getContextualActions(first.module, first.eventType, first.id);
        return {
          id: `group-${first.module}-${first.eventType}-${first.id}`,
          module: first.module,
          eventType: first.eventType,
          title: `${group.length} ${definition?.label.toLowerCase()} events`,
          description: `Grouped ${group.length} ${first.eventType} events`,
          href: definition?.href(first.id) || "/admin",
          createdAt: first.createdAt,
          unread: group.some(item => item.unread),
          pinnedAt: group.some(item => item.pinnedAt) ? new Date().toISOString() : null,
          reminderAt: null,
          score: Math.max(...group.map(item => item.score)),
          attention: group.some(item => item.attention),
          actorType: "grouped",
          contextualActions,
          groupCount: group.length,
          groupItems: group,
          thumbnailUrl: first.thumbnailUrl,
          mediaType: first.mediaType,
        };
      });

    // Combine ungrouped items with grouped items
    const groupedIds = new Set(groupedFeedItems.flatMap(g => g.groupItems.map(i => i.id)));
    const ungroupedItems = items.filter(item => !groupedIds.has(item.id));
    groupedItems = [...ungroupedItems, ...groupedFeedItems];
  }

  // Sort by priority: pinned -> reminder due -> attention -> score -> recency
  groupedItems.sort((a, b) => {
    if (a.pinnedAt && !b.pinnedAt) return -1;
    if (!a.pinnedAt && b.pinnedAt) return 1;
    const aReminderDue = a.reminderAt ? new Date(a.reminderAt).getTime() <= now.getTime() : false;
    const bReminderDue = b.reminderAt ? new Date(b.reminderAt).getTime() <= now.getTime() : false;
    if (aReminderDue && !bReminderDue) return -1;
    if (!aReminderDue && bReminderDue) return 1;
    if (a.attention && !b.attention) return -1;
    if (!a.attention && b.attention) return 1;
    if (b.score !== a.score) return b.score - a.score;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const last = groupedItems.at(-1);
  return {
    items: groupedItems,
    nextCursor: groupedItems.length > limit && last ? encodeCursor(new Date(last.createdAt), last.id) : null,
    filters: activityFilters.filter(({ module: filterModule }) => items.some(item => item.module === filterModule)),
  };
}

export async function updateActivityState(userId: string, eventId: string, action: string, value?: unknown) {
  const event = await db.query.activityEvents.findFirst({ where: and(eq(activityEvents.id, eventId), eq(activityEvents.creatorId, userId)) });
  if (!event) return null;
  const current = await db.query.activityUserState.findFirst({ where: and(eq(activityUserState.userId, userId), eq(activityUserState.eventId, eventId)) });
  const dateValue = (input: unknown) => {
    if (input === null || input === false) return null;
    const date = new Date(String(input));
    return Number.isFinite(date.getTime()) ? date : undefined;
  };
  const now = new Date();
  const changes: typeof activityUserState.$inferInsert = { userId, eventId };
  switch (action) {
    case "read": changes.readAt = now; break;
    case "unread": changes.readAt = null; break;
    case "pin": changes.pinnedAt = now; break;
    case "unpin": changes.pinnedAt = null; break;
    case "dismiss": changes.dismissedAt = now; break;
    case "undo-dismiss": changes.dismissedAt = null; break;
    case "snooze": {
      const until = dateValue(value);
      if (!until || until <= now) throw new Error("Snooze time must be in the future.");
      changes.snoozedUntil = until;
      break;
    }
    case "unsnooze": changes.snoozedUntil = null; break;
    case "remind": {
      const at = dateValue(value);
      if (!at || at <= now) throw new Error("Reminder time must be in the future.");
      changes.reminderAt = at;
      await db.update(activityReminders).set({ status: "cancelled", cancelledAt: now }).where(and(eq(activityReminders.userId, userId), eq(activityReminders.eventId, eventId), eq(activityReminders.status, "scheduled")));
      await db.insert(activityReminders).values({ userId, eventId, entityType: event.entityType, entityId: event.entityId, scheduledAt: at, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" });
      break;
    }
    case "cancel-reminder":
      changes.reminderAt = null;
      await db.update(activityReminders).set({ status: "cancelled", cancelledAt: now }).where(and(eq(activityReminders.userId, userId), eq(activityReminders.eventId, eventId), eq(activityReminders.status, "scheduled")));
      break;
    case "contextual-action":
      return { success: true, action: value };
    default: throw new Error("Unsupported activity action.");
  }
  const [saved] = await db.insert(activityUserState).values(changes).onConflictDoUpdate({
    target: [activityUserState.userId, activityUserState.eventId],
    set: { ...changes, updatedAt: now },
  }).returning();
  return saved ?? current ?? null;
}

export async function trackRecentAccess(userId: string, entityType: string, entityId: string) {
  if (entityId.length > 100) return false;
  const owned = entityType === "clients" ? await db.query.clients.findFirst({ where: and(eq(clients.id, entityId), eq(clients.creatorId, userId)), columns: { id: true } })
    : entityType === "projects" ? await db.query.projects.findFirst({ where: and(eq(projects.id, entityId), eq(projects.creatorId, userId)), columns: { id: true } })
    : entityType === "galleries" ? await db.query.galleries.findFirst({ where: and(eq(galleries.id, entityId), eq(galleries.creatorId, userId)), columns: { id: true } })
    : entityType === "quotes" ? await db.query.quotes.findFirst({ where: and(eq(quotes.id, entityId), eq(quotes.creatorId, userId)), columns: { id: true } })
    : entityType === "invoices" ? await db.query.invoices.findFirst({ where: and(eq(invoices.id, entityId), eq(invoices.creatorId, userId)), columns: { id: true } })
    : entityType === "contracts" ? await db.query.contracts.findFirst({ where: and(eq(contracts.id, entityId), eq(contracts.creatorId, userId)), columns: { id: true } })
    : entityType === "portfolio" ? await db.query.creatorPortfolios.findFirst({ where: eq(creatorPortfolios.userId, userId), columns: { id: true } })
    : null;
  if (!owned) return false;
  const now = new Date();
  const [record] = await db.insert(recentAccess).values({ userId, entityType, entityId, lastAccessedAt: now }).onConflictDoUpdate({
    target: [recentAccess.userId, recentAccess.entityType, recentAccess.entityId],
    set: { lastAccessedAt: now },
  }).returning();
  return Boolean(record);
}

export async function deliverDueActivityReminders(options: { limit?: number; now?: Date; send: (recipient: string, subject: string, text: string) => Promise<void> }) {
  const now = options.now ?? new Date();
  const limit = Math.min(100, Math.max(1, options.limit ?? 25));
  const claimTransaction = await db.transaction(async (tx) => {
    const staleProcessing = new Date(now.getTime() - 10 * 60_000);
    const due = await tx.select({ id: activityReminders.id }).from(activityReminders)
      .where(or(
        and(eq(activityReminders.status, "scheduled"), lt(activityReminders.scheduledAt, new Date(now.getTime() + 1))),
        and(eq(activityReminders.status, "processing"), lt(activityReminders.scheduledAt, new Date(now.getTime() + 1)), lt(activityReminders.updatedAt, staleProcessing)),
      ))
      .orderBy(activityReminders.scheduledAt).limit(limit).for("update", { skipLocked: true });
    if (!due.length) return [];
    return tx.update(activityReminders).set({ status: "processing", updatedAt: now }).where(inArray(activityReminders.id, due.map((row) => row.id))).returning({ id: activityReminders.id, userId: activityReminders.userId, eventId: activityReminders.eventId, entityType: activityReminders.entityType, entityId: activityReminders.entityId, scheduledAt: activityReminders.scheduledAt });
  });
  let delivered = 0;
  let failed = 0;
  for (const row of claimTransaction) {
    try {
      const event = row.eventId ? await db.query.activityEvents.findFirst({ where: and(eq(activityEvents.id, row.eventId), eq(activityEvents.creatorId, row.userId)) }) : null;
      const recipient = await db.query.users.findFirst({ where: eq(users.id, row.userId), columns: { email: true } });
      const permitted = event ? await isActivityEntityAccessible(row.userId, event.entityType, event.entityId) : Boolean(row.entityType && row.entityId && await isActivityEntityAccessible(row.userId, row.entityType, row.entityId));
      if (!recipient?.email || !permitted) {
        await db.update(activityReminders).set({ status: "cancelled", cancelledAt: now, updatedAt: now }).where(eq(activityReminders.id, row.id));
        continue;
      }
      const title = event?.title ?? "Reminder";
      const link = event?.href ? new URL(event.href, process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").toString() : process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000/admin";
      await options.send(recipient.email, `Reminder: ${title}`, `You asked to be reminded about ${title}.\n\nOpen: ${link}`);
      await db.update(activityReminders).set({ status: "delivered", deliveredAt: now, updatedAt: now }).where(eq(activityReminders.id, row.id));
      if (row.eventId) await db.update(activityUserState).set({ reminderAt: null, updatedAt: now }).where(and(eq(activityUserState.userId, row.userId), eq(activityUserState.eventId, row.eventId)));
      delivered += 1;
    } catch (error) {
      console.error("Activity reminder delivery failed", { reminderId: row.id, errorName: error instanceof Error ? error.name : typeof error });
      await db.update(activityReminders).set({ status: "failed", updatedAt: now }).where(eq(activityReminders.id, row.id));
      failed += 1;
    }
  }
  return { processed: claimTransaction.length, delivered, failed };
}

async function isActivityEntityAccessible(userId: string, entityType: string, entityId: string) {
  if (entityType === "client") return Boolean(await db.query.clients.findFirst({ where: and(eq(clients.id, entityId), eq(clients.creatorId, userId)), columns: { id: true } }));
  if (entityType === "project") return Boolean(await db.query.projects.findFirst({ where: and(eq(projects.id, entityId), eq(projects.creatorId, userId)), columns: { id: true } }));
  if (entityType === "gallery") return Boolean(await db.query.galleries.findFirst({ where: and(eq(galleries.id, entityId), eq(galleries.creatorId, userId)), columns: { id: true } }));
  if (entityType === "quote") return Boolean(await db.query.quotes.findFirst({ where: and(eq(quotes.id, entityId), eq(quotes.creatorId, userId)), columns: { id: true } }));
  if (entityType === "invoice") return Boolean(await db.query.invoices.findFirst({ where: and(eq(invoices.id, entityId), eq(invoices.creatorId, userId)), columns: { id: true } }));
  if (entityType === "contract") return Boolean(await db.query.contracts.findFirst({ where: and(eq(contracts.id, entityId), eq(contracts.creatorId, userId)), columns: { id: true } }));
  if (entityType === "portfolio") return Boolean(await db.query.creatorPortfolios.findFirst({ where: eq(creatorPortfolios.userId, userId), columns: { id: true } }));
  return false;
}

export async function listRecentAccess(userId: string) {
  const rows = await db.select().from(recentAccess).where(eq(recentAccess.userId, userId)).orderBy(desc(recentAccess.lastAccessedAt)).limit(30);
  const records = await Promise.all(rows.map(async (row) => {
    const target = row.entityType === "clients" ? await db.query.clients.findFirst({ where: and(eq(clients.id, row.entityId), eq(clients.creatorId, userId)), columns: { name: true } })
      : row.entityType === "projects" ? await db.query.projects.findFirst({ where: and(eq(projects.id, row.entityId), eq(projects.creatorId, userId)), columns: { name: true } })
      : row.entityType === "galleries" ? await db.query.galleries.findFirst({ where: and(eq(galleries.id, row.entityId), eq(galleries.creatorId, userId)), columns: { title: true } })
      : row.entityType === "quotes" ? await db.query.quotes.findFirst({ where: and(eq(quotes.id, row.entityId), eq(quotes.creatorId, userId)), columns: { title: true } })
      : row.entityType === "invoices" ? await db.query.invoices.findFirst({ where: and(eq(invoices.id, row.entityId), eq(invoices.creatorId, userId)), columns: { title: true, invoiceNumber: true } })
      : row.entityType === "contracts" ? await db.query.contracts.findFirst({ where: and(eq(contracts.id, row.entityId), eq(contracts.creatorId, userId)), columns: { title: true } })
      : null;
    const labels: Record<string, string> = { clients: "client", projects: "project", galleries: "gallery", quotes: "quotation", invoices: "invoice", contracts: "contract" };
    const name = target ? ("invoiceNumber" in target ? target.invoiceNumber : "title" in target ? target.title : target.name) : undefined;
    const itemTitle = row.entityType === "portfolio" ? "Recently accessed portfolio" : `Recently accessed ${labels[row.entityType] ?? "record"}`;
    const base = row.entityType === "portfolio" ? "/admin/portfolio" : `/admin/${row.entityType}`;
    return { id: `access-${row.id}`, module: "recent-access", eventType: "accessed", title: itemTitle, description: name ?? "Record no longer available", href: row.entityType === "portfolio" ? base : `${base}/${row.entityId}`, createdAt: row.lastAccessedAt.toISOString(), unread: false, pinnedAt: null, reminderAt: null };
  }));
  return records.filter((record) => record.description !== "Record no longer available");
}

// Analytics publishing function
export async function publishAnalyticsSummary(input: {
  creatorId: string;
  module: "analytics";
  eventType: "portfolio_weekly" | "portfolio_monthly" | "gallery_engagement" | "client_activity_summary";
  entityType: string;
  entityId: string;
  title: string;
  description: string;
  href: string;
  metadata?: Record<string, unknown>;
  groupingKey: string;
}) {
  const idempotencyKey = `${input.creatorId}:analytics:${input.eventType}:${input.groupingKey}`;
  return publishActivity({
    creatorId: input.creatorId,
    actorId: input.creatorId,
    actorType: "analytics",
    module: "analytics",
    eventType: input.eventType,
    entityType: input.entityType,
    entityId: input.entityId,
    title: input.title,
    description: input.description,
    href: input.href,
    metadata: input.metadata,
    idempotencyKey,
    groupingKey: input.groupingKey,
  });
}
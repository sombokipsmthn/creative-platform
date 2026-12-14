# Smart Recents & Unified Activity System — Implementation Plan

**Based on:** Pre-implementation audit (`docs/SMART-ACTIVITY-AUDIT.md`)  
**Date:** 2026-12-08  
**Status:** Approved for implementation

---

## 1. Intent & Why

Build a unified, intelligent **Recent** section as the first functional area on the admin dashboard. Consolidate recent work, client activity, business transactions, notifications, and analytics into a single, compact interface that feels native to the platform.

**Why now:** The platform has grown to 13+ modules with fragmented activity signals. Creators need a single place to see what matters — client feedback, overdue payments, upcoming deadlines, portfolio milestones — without checking each module separately.

---

## 2. Goals, Non-Goals, Anti-Goals

### Goals
- ✅ Recent section appears below dashboard header, above stats (already done)
- ✅ Real business events from all 13 modules (currently 7 modules, 1 event each)
- ✅ Intelligent prioritisation (pin > reminder due > attention > unread > priority > recency)
- ✅ Meaningful grouping ("24 photos downloaded" not 24 rows)
- ✅ Personal actions: pin, remind (presets + custom), snooze (presets), read/unread, dismiss with undo
- ✅ Context-specific actions per event type
- ✅ Recent access tracking (Microsoft 365 style)
- ✅ Analytics summaries as occasional feed items
- ✅ Full activity history with search, filters, pagination
- ✅ Desktop (5 items), tablet (adaptive), mobile (3 items + touch gestures)
- ✅ Dark/light themes, keyboard & touch accessible
- ✅ No dashboard performance regression

### Non-Goals
- ❌ Redesign the entire dashboard
- ❌ Replace existing notification infrastructure (this IS the notification infrastructure)
- ❌ Build a separate mobile app or PWA-only experience
- ❌ Introduce LLM/AI for prioritisation (deterministic scoring only)
- ❌ Create new database tables (extend existing via JSONB)

### Anti-Goals
- 🚫 Fake/placeholder events for unsupported modules
- 🚫 Hardcoded priority logic scattered across modules
- 🚫 Grouping financial transactions in ways that obscure details
- 🚫 Blocking dashboard render on activity feed
- 🚫 Exposing restricted data via activity titles/metadata

---

## 3. Constraints

| Constraint | Detail |
|------------|--------|
| Stack | Next.js 15 App Router, React 19, TypeScript, Tailwind v4, Drizzle ORM, Better Auth |
| Design System | shadcn/ui primitives only (`src/components/ui/`), semantic tokens from `globals.css` |
| Auth | All routes via `withCreatorApi`; workspace isolation via `creatorId` |
| Database | Neon Postgres; migrations via Drizzle; no destructive changes |
| Performance | Single aggregated feed request; cursor pagination; Server-Timing header |
| Testing | Unit + integration + E2E; lint, typecheck, build must pass |

---

## 4. Approaches Considered

### Approach A: Extend Existing Infrastructure (Selected)
**What:** Build on the existing `activity_events`, `activity_user_state`, `activity_reminders`, `recent_access` tables, registry, service, API, and UI components.

**Trade-offs:**
- ✅ 60% already implemented; minimal new code
- ✅ Consistent with existing patterns (Better Auth, Drizzle, shadcn)
- ✅ No schema migrations needed for new event types
- ✅ Proven permission model
- ⚠️ Requires disciplined registry-first event additions
- ⚠️ Grouping logic must be integrated carefully into feed query

### Approach B: New Separate Notification System
**What:** Build a parallel notification/activity system with new tables and components.

**Trade-offs:**
- ❌ Duplicates existing working infrastructure
- ❌ Two sources of truth for "what happened"
- ❌ Migration burden for existing activity data
- ❌ Violates "don't duplicate infrastructure" principle

### Approach C: Client-Side Aggregation
**What:** Fetch from each module's API on dashboard load and merge in browser.

**Trade-offs:**
- ❌ N+1 network requests (13+ modules)
- ❌ No server-side filtering/pagination
- ❌ No real-time grouping or scoring
- ❌ Can't support reminders/snooze reliably

**Decision:** Approach A — extend existing infrastructure. It aligns with the brief's proposed architecture and leverages substantial completed work.

---

## 5. Architecture Implementation

### 5.1 Event Registry Expansion (`src/lib/activity/registry.ts`)

Add ~50 `ActivityDefinition` entries covering all validated events from 13 modules. Each definition includes:

```typescript
{
  module: "galleries",
  eventType: "downloaded",
  label: "Gallery downloaded",
  href: (entityId) => `/admin/galleries/${entityId}`,
  basePriority: 4,  // Client engagement
  attention: false,
  groupable: true,  // Can be grouped with same entity+actor
  contextualActions: ["viewDownloadActivity"],
  actorTypes: ["client"],  // Who typically triggers this
}
```

**Module Coverage Plan:**

| Module | Events to Register | Trigger Source |
|--------|-------------------|----------------|
| Galleries | created, updated, published, shared, downloaded, client_favourites, client_selections, comments | Gallery service, webhook handlers |
| Media | upload_completed, upload_failed, processing_completed, processing_failed | Upload audit, R2 webhooks |
| Projects | created, updated, completed, deadline_approaching | Project service, cron |
| Clients | created, enquiry_received, feedback_received | Client service, gallery feedback |
| Quotes | created, sent, viewed, accepted, declined, revision_requested | Quote service, client portal |
| Invoices | created, sent, viewed, paid, overdue | Invoice service, payment webhook, cron |
| Payments | received, recorded, failed, refunded | Payment service, provider webhooks |
| Contracts | created, sent, viewed, signed, declined | Contract service, signing webhook |
| Portfolio | visitor_milestone, engagement_summary, enquiry_received | Analytics aggregation (cron) |
| Bookings | created, confirmed, cancelled, rescheduled | Studio events service |
| Tasks | assigned, completed, deadline_approaching | New: task module or project milestones |
| Team | mention, assignment, approval_request | New: collaboration features |
| Analytics | portfolio_summary, gallery_engagement, client_activity_summary | Background aggregation |

### 5.2 Service Layer Enhancements (`src/lib/activity/service.ts`)

**Changes to `getActivityFeed()`:**
1. Apply `scoreActivity()` to all items
2. Sort by: pinned → reminder due → attention → score DESC → createdAt DESC
3. Apply `groupableEvents()` **after** fetching but **before** pagination
4. Transform grouped items into single feed entries with `groupCount`, `groupItems[]`
5. Inject analytics summary events (from new analytics module)

**New Function: `publishAnalyticsSummary()`**
- Called by cron job
- Aggregates portfolio/gallery/client data
- Publishes as `analytics` module events with `actorType: "analytics"`
- Uses `groupingKey` like `analytics:portfolio:weekly:2026-W49` for deduplication

### 5.3 API Routes

**`/api/activity/route.ts`** — Pass through `grouped` parameter; return grouped structure.

**`/api/activity/[id]/route.ts`** — Already supports all actions; add `contextualAction` handler.

### 5.4 UI Components

**New: `src/components/admin/ActivityRow.tsx`**
- Shared component for both dashboard widget and history page
- Handles single and grouped items
- Expandable detail for grouped items
- Contextual action menu (dynamic per event type)
- Mobile: long-press → Sheet; swipe-to-dismiss → CSS animation + undo toast

**Enhanced: `src/components/admin/RecentActivity.tsx`**
- Use `ActivityRow` component
- Mobile bottom-sheet for reminders/filters (reuse `Sheet` primitive)
- Safe-area padding
- Swipe-to-dismiss with 5s undo

**Enhanced: `src/app/admin/activity/page.tsx`**
- Use `ActivityRow` component
- Grouped rendering with expand/collapse
- Analytics items with expandable preview

**New: `src/hooks/useTrackRecentAccess.ts`**
- Client-side hook called from page/layout components
- Debounced (1s) to avoid duplicate calls on navigation
- Excludes routes: `/admin/settings/*`, `/admin/login`, `/admin/onboarding`, `/api/*`

---

## 6. Implementation Phases (Detailed)

### Phase 1: Event Registry & Definitions (Days 1-2)

**Deliverable:** `registry.ts` with 50+ validated event definitions.

**Steps:**
1. Audit each module for real event triggers (grep for service methods, webhook handlers, DB hooks)
2. For each validated event, add `ActivityDefinition` with:
   - `module`, `eventType`, `label`
   - `href` resolver (entityId → URL)
   - `basePriority` (1-5 per brief priority order)
   - `attention` flag (true for overdue, client feedback, approvals)
   - `groupable` boolean
   - `contextualActions` array (action keys)
   - `actorTypes` array
3. Extend `ActivityModule` type and `entityTables` in service
4. Update `activityFilters` for UI

**Validation:** Each definition must map to an actual code path that can call `publishActivity()`.

### Phase 2: Event Publishing Integration (Days 2-4)

**Deliverable:** All modules publishing real events.

**Steps per module:**
1. Identify completion points (e.g., `quotes.ts` → `sendQuote()`, `acceptQuote()`)
2. Call `publishActivity()` with:
   - `creatorId`, `actorId`, `actorType`
   - `module`, `eventType`
   - `entityType`, `entityId`
   - `title`, `description`, `href`
   - `metadata` (structured data for grouping/actions)
   - `idempotencyKey` (deterministic: `${creatorId}:${module}:${eventType}:${entityId}:${version}`)
   - `groupingKey` (for groupable events: `${module}:${eventType}:${entityId}:${actorId}`)
3. For critical paths (payments, contracts): use transactional outbox pattern
4. Backfill script for historical data (idempotent, runnable multiple times)

**Priority Order:**
1. Galleries (downloads, favourites, selections, comments — high user value)
2. Quotes/Invoices/Payments/Contracts (financial — attention events)
3. Projects/Clients (workflow events)
4. Media (upload/processing)
5. Portfolio/Bookings/Tasks/Team (analytics/collaboration)

### Phase 3: Feed Intelligence (Days 4-5)

**Deliverable:** Scored, grouped, analytics-injected feed.

**Changes:**
1. `getActivityFeed()`:
   - Fetch raw events (existing query)
   - Map to scored items
   - Sort by priority algorithm
   - Group using `groupableEvents()` (10min window, same entity+actor)
   - Inject analytics events (if any due)
   - Paginate **after** grouping
2. Return structure:
   ```typescript
   {
     items: FeedItem[];  // Single or GroupedFeedItem
     nextCursor: string | null;
     groups: GroupedFeedItem[];  // For grouped items
     analytics: AnalyticsFeedItem[];
   }
   ```

### Phase 4: Analytics Aggregation (Days 5-7)

**Deliverable:** Weekly/monthly analytics summaries as feed items.

**Infrastructure:**
- Vercel Cron job (daily at 06:00) → calls aggregation endpoint
- Aggregation reads: portfolio visits, gallery downloads/favourites, client enquiries
- Computes: week-over-week %, milestones (100th visit, 50th download)
- Publishes via `publishAnalyticsSummary()` with deduplication keys

**Event Types:**
- `analytics:portfolio_weekly` — "Your portfolio received 128 visits this week, up 24%"
- `analytics:gallery_engagement` — "Christmas Campaign: 45 downloads, 12 favourites"
- `analytics:client_activity` — "3 clients downloaded galleries today"

**UI:** Compact row with expandable preview (simple text, no charts).

### Phase 5: Contextual Actions & Reminders UX (Days 7-9)

**Deliverable:** Complete action menu per brief.

**Component: `ReminderPicker.tsx`** (Sheet-based)
- Presets: 1 hour, Later today (5pm), Tomorrow 9am, Next week (Mon 9am), Custom
- Custom: date/time picker (reuse `Calendar` + `Select` primitives)
- Timezone-aware (uses `Intl.DateTimeFormat().resolvedOptions().timeZone`)

**Component: `ActivityRow.tsx` contextual menu**
```typescript
const contextualActions: Record<string, ActionDef[]> = {
  "quotes:feedback_received": [{ label: "Review feedback", href: "/admin/quotes/...?tab=feedback" }],
  "invoices:overdue": [{ label: "Send payment reminder", action: "send_reminder" }],
  "contracts:signed": [{ label: "View signed contract", href: "/admin/contracts/..." }],
  "galleries:downloaded": [{ label: "View download activity", href: "/admin/galleries/...?tab=activity" }],
  "clients:enquiry_received": [{ label: "Respond", href: "/admin/clients/...?tab=enquiries" }],
  // ... etc
};
```

**Mobile Enhancements:**
- Long-press (500ms) → open Sheet with same actions
- Swipe left → dismiss with undo toast (5s)
- Bottom-sheet for reminder picker (not dropdown)
- Safe-area insets: `pb-safe`, `pt-safe` utility classes

### Phase 6: Recent Access Automation (Days 9-10)

**Deliverable:** Automatic tracking on page visits.

**Hook: `useTrackRecentAccess(entityType, entityId)`**
- Call from: gallery detail, project detail, client detail, quote/invoice/contract pages
- Debounced 1s, deduplicated by `recent_access` unique constraint
- Excludes: settings, auth, onboarding, API routes

**Middleware (optional):** Server-side tracking for SSR pages.

### Phase 7: Responsive & iOS Polish (Days 10-12)

**Checklist:**
- [ ] Desktop: 5 items, hover menus, keyboard nav
- [ ] Tablet: adaptive (4-5 items), touch targets 44×44pt
- [ ] Mobile: 3 items, long-press Sheet, swipe dismiss, safe areas
- [ ] Dark/light: all tokens semantic, no hardcoded colors
- [ ] Focus visible: ring-2 ring-ring on all interactive
- [ ] ARIA: labels, roles, live regions for undo toast
- [ ] iOS Safari: test `-webkit-overflow-scrolling`, momentum scroll

### Phase 8: Testing & Performance (Days 12-14)

**Tests:**
| Type | Target |
|------|--------|
| Unit | `scoreActivity()`, `groupableEvents()`, `publishActivity()` idempotency, reminder scheduling |
| Integration | Event publishing → feed retrieval; permission checks; cron delivery |
| E2E | Pin/snooze/remind/dismiss flows; mobile gestures; filter/search/pagination |
| Role-based | Admin vs member vs client portal access |

**Performance:**
- Dashboard load: measure `Server-Timing` header before/after
- Lighthouse CI: ensure no regression >5% on LCP/CLS/TBT
- Bundle size: no new heavy deps (date-fns, lucide already in use)

**Quality Gates:**
```bash
npm run design-system:check
npm run lint
npx tsc --noEmit
npm test
npm run build
```

---

## 7. File Changes Summary

### New Files
```
src/lib/activity/analytics.ts              # Analytics aggregation & publishing
src/lib/activity/contextualActions.ts      # Action definitions per event type
src/hooks/useTrackRecentAccess.ts          # Client-side access tracking
src/components/admin/ActivityRow.tsx       # Shared row (single + grouped)
src/components/admin/ReminderPicker.tsx    # Sheet-based reminder picker
src/app/api/cron/analytics-aggregation/route.ts  # Vercel Cron endpoint
```

### Modified Files
```
src/lib/activity/registry.ts               # +50 event definitions
src/lib/activity/service.ts                # Scoring, grouping, analytics injection
src/app/api/activity/route.ts              # Grouped response structure
src/app/api/activity/[id]/route.ts         # Contextual action handler
src/components/admin/RecentActivity.tsx    # ActivityRow, mobile enhancements
src/app/admin/activity/page.tsx            # ActivityRow, grouped rendering
src/app/admin/page.tsx                     # No changes (already integrated)
src/app/galleries/[id]/page.tsx            # useTrackRecentAccess
src/app/admin/projects/[id]/page.tsx       # useTrackRecentAccess
src/app/admin/clients/[id]/page.tsx        # useTrackRecentAccess
src/app/admin/quotes/[id]/page.tsx         # useTrackRecentAccess
src/app/admin/invoices/[id]/page.tsx       # useTrackRecentAccess
src/app/admin/contracts/[id]/page.tsx      # useTrackRecentAccess
Various service files                      # publishActivity() calls
```

### Database
- **No new migrations** — existing schema sufficient
- Optional: add `updated_at` to `activity_reminders` (already in 0011 migration)

---

## 8. Test Evidence Requirements

Per brief Section 19, provide:

1. **Unit tests** — `src/lib/activity/*.test.ts` for scoring, grouping, deduplication
2. **Integration tests** — API tests for permissions, workspace isolation
3. **E2E tests** — Playwright: pin, snooze, remind, dismiss, mobile gestures
4. **Reminder tests** — Scheduling, delivery, timezone, cancellation
5. **Screenshots** — Desktop/tablet/mobile, light/dark, all states
6. **Performance** — Before/after dashboard `Server-Timing`, Lighthouse CI
7. **Migration docs** — None needed (no schema changes), but document backfill script

---

## 9. Known Limitations & Future Work

| Limitation | Mitigation / Future |
|------------|---------------------|
| No real-time updates (polling only) | Add Vercel Realtime / WebSocket in Phase 2+ |
| Grouping window fixed at 10min | Make configurable per module in registry |
| Analytics only weekly/monthly | Add daily/hourly for high-volume creators |
| No cross-workspace activity | Not needed (strict isolation) |
| Custom reminder recurrence | Add `recurrenceRule` to `activity_reminders` later |

---

## 10. Integration Guide for Future Modules

To add activity support for a new module:

1. **Add module to types:**
   ```typescript
   // registry.ts
   export type ActivityModule = "..." | "newmodule";
   // service.ts
   const entityTables = { ..., newmodule: "newmodule_table" };
   ```

2. **Register event definitions:**
   ```typescript
   { module: "newmodule", eventType: "created", label: "...", href: ..., basePriority: 3, ... }
   ```

3. **Call `publishActivity()`** at business operation completion points.

4. **Add to `activityFilters`** for UI filter menu.

5. **Define contextual actions** in `contextualActions.ts`.

6. **Add `useTrackRecentAccess`** to module detail pages.

7. **Test** — unit, integration, E2E.

---

## 11. Approval & Next Steps

**Status:** Plan approved. Ready to begin Phase 1.

**Next action:** Start expanding `src/lib/activity/registry.ts` with validated event definitions from each module.

**Checkpoint:** End of Phase 1 (Day 2) — review registry completeness with module owners before publishing integration.
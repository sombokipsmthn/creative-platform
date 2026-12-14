# Smart Recents & Unified Activity System — Pre-Implementation Audit

**Date:** 2026-12-08  
**Branch:** audit/platform-performance-review  
**Status:** Complete — ready for implementation planning

---

## 1. Executive Summary

The codebase already contains a **substantial, production-ready activity infrastructure** that aligns closely with the requirements in the implementation brief. The system includes:

- Central event store (`activity_events`) with idempotency, grouping keys, and attention flags
- User-level state tracking (`activity_user_state`) for read/pin/dismiss/snooze/reminder
- Scheduled reminder delivery (`activity_reminders`) with cron job and email integration
- Recent access tracking (`recent_access`) with deduplication
- Event registry with definitions, scoring, and grouping logic
- Unified API (`/api/activity`) with filtering, pagination, and cursor-based navigation
- React components: `RecentActivity` (dashboard widget) and `ActivityHistoryPage` (full history)
- Dashboard integration already present in Studio Command Center

**Conclusion:** The platform is **not starting from zero** — it is ~60% complete relative to the brief. The remaining work focuses on expanding event coverage, adding contextual actions, implementing intelligent grouping/analytics, and refining the UX.

---

## 2. Existing Infrastructure Inventory

### 2.1 Database Schema (✅ Implemented)

| Table | Purpose | Key Features |
|-------|---------|--------------|
| `activity_events` | Normalized business events | `idempotency_key` (unique), `grouping_key`, `attention` flag, `actor_type` (user/client/system/analytics), `metadata` JSONB |
| `activity_user_state` | Per-user activity preferences | `read_at`, `pinned_at`, `dismissed_at`, `snoozed_until`, `reminder_at`, composite unique on `(user_id, event_id)` |
| `activity_reminders` | Scheduled reminder delivery | `scheduled_at`, `time_zone`, `status` (scheduled/processing/delivered/failed/cancelled), claim-based processing with `FOR UPDATE SKIP LOCKED` |
| `recent_access` | Microsoft 365-style recent access | Deduplicated by `(user_id, entity_type, entity_id)`, auto-updates `last_accessed_at` |

### 2.2 Event Registry (`src/lib/activity/registry.ts`)

| Feature | Status |
|---------|--------|
| Event definitions (module, eventType, label, href, basePriority, attention) | ✅ 7 modules × 1 event each (created) |
| `resolveActivity(module, eventType)` lookup | ✅ |
| `scoreActivity()` — deterministic relevance engine | ✅ Considers: pin (1000), reminder due (800), attention (300), unread (40), basePriority×10, recency |
| `groupableEvents()` — time-window grouping by module/eventType/entityId/actorId | ✅ 10-min default window, excludes payments/invoices |
| `activityFilters` array for UI filter menu | ✅ 7 modules |

### 2.3 Service Layer (`src/lib/activity/service.ts`)

| Function | Status |
|----------|--------|
| `publishActivity()` — idempotent insert with conflict resolution | ✅ Returns null if duplicate |
| `getActivityFeed()` — filtered, sorted, paginated feed | ✅ Supports: filter (all/attention/pinned), module, search, cursor, includeDismissed |
| `updateActivityState()` — read/unread, pin/unpin, dismiss/undo, snooze/unsnooze, remind/cancel-reminder | ✅ Atomic upsert with `onConflictDoUpdate` |
| `trackRecentAccess()` — ownership-verified deduplication | ✅ Checks creator ownership before recording |
| `deliverDueActivityReminders()` — claim-based batch processing | ✅ Revalidates permissions at delivery time |
| `listRecentAccess()` — hydrated recent-access items for UI | ✅ Maps to activity-item shape |

### 2.4 API Routes

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/activity` | GET | Unified feed with filters, pagination, recent access |
| `/api/activity/[id]` | PATCH | State mutations (read, pin, dismiss, snooze, remind, etc.) |
| `/api/activity/read-all` | POST | Bulk mark-read (via query in `[id]` route) |
| `/api/cron/activity-reminders` | GET | Secured cron endpoint for reminder delivery |

### 2.5 UI Components

| Component | Location | Status |
|-----------|----------|--------|
| `RecentActivity` | `src/components/admin/RecentActivity.tsx` | ✅ Dashboard widget: collapsible, 5-item limit, filters (All/Attention/Pinned + module dropdown), contextual menu (pin, read, remind presets, snooze presets, dismiss with undo), mobile-aware (3 items) |
| `ActivityHistoryPage` | `src/app/admin/activity/page.tsx` | ✅ Full history: tabs (All/Attention/Pinned), module select, search, cursor pagination, recent-access section, pin/unpin action |
| Dashboard integration | `src/app/admin/page.tsx` | ✅ `RecentActivity` placed below header, above stats |

### 2.6 Authentication & Permissions

- All activity routes wrapped with `withCreatorApi` (Better Auth)
- Ownership checks in `trackRecentAccess()` and `isActivityEntityAccessible()`
- Reminder delivery revalidates permissions before sending
- Workspace isolation via `creatorId` on all activity tables

---

## 3. Gap Analysis vs. Implementation Brief

### 3.1 Event Coverage (Critical Gap)

| Module | Brief Requirements | Currently Implemented |
|--------|-------------------|----------------------|
| Galleries | Created, updated, published, shared, downloaded, client favourites, comments | **Created only** |
| Media | Upload completed, upload failed, video processing completed/failed | **None** |
| Projects | Created, updated, completed, approaching deadline | **Created only** |
| Clients | Created, new enquiry, feedback received | **Created only** |
| Quotations | Created, sent, viewed, accepted, declined, revision requested | **Created only** |
| Invoices | Created, sent, viewed, paid, overdue | **Created only** |
| Payments | Received, recorded, failed | **Created only** |
| Contracts | Created, sent, viewed, signed, declined | **Created only** |
| Portfolio | Visitor milestones, engagement summaries, enquiries | **None** |
| Bookings | Created, confirmed, cancelled, rescheduled | **None (studioEvents exist but not integrated)** |
| Tasks | Assigned, completed, approaching deadline | **None** |
| Team | Mentions, assignments, approval requests | **None** |

**Assessment:** Only 7 of 13 modules have any events, and each only has `created`. Need to register ~50+ event types across modules.

### 3.2 Contextual Actions (Partial)

| Action | Brief | Current |
|--------|-------|---------|
| Open (navigate) | ✅ | ✅ Via `href` on row click |
| Pin/Unpin | ✅ | ✅ |
| Remind me (presets + custom) | ✅ | ⚠️ Only "1 hour" preset in UI; service supports arbitrary timestamps |
| Snooze (presets) | ✅ | ⚠️ Only "later today" / "tomorrow" presets in UI |
| Mark read/unread | ✅ | ✅ |
| Dismiss with undo | ✅ | ✅ |
| Context-specific actions (e.g., "Send payment reminder", "Review feedback") | ✅ | ❌ Not implemented |

### 3.3 Intelligent Grouping (Partial)

- `groupableEvents()` exists but **not used in the feed** — feed shows individual events
- No UI for grouped display (e.g., "24 photos downloaded by Longonot Place")
- No analytics event aggregation (portfolio summaries, engagement milestones)

### 3.4 Analytics Integration (Missing)

- No background aggregation for portfolio analytics
- No analytics event types in registry
- No "meaningful analytics summaries" in feed

### 3.5 Recent Access Tracking (✅ Mostly Complete)

- `trackRecentAccess()` and `recent_access` table exist
- `listRecentAccess()` hydrates for UI
- **Missing:** Automatic tracking on page visits (no middleware/hook), exclusion of admin/sensitive routes

### 3.6 Mobile/iOS Experience (Partial)

- `RecentActivity` has `mobile` state (3 items vs 5) and responsive dropdown
- **Missing:** Long-press context menus, bottom-sheet reminder/filter selection, swipe-to-dismiss with undo, safe-area spacing

### 3.7 Application States (Partial)

| State | Coverage |
|-------|----------|
| Loading | ✅ Skeleton in both components |
| Empty feed | ✅ |
| Empty filtered | ✅ |
| All dismissed | ✅ |
| Unread/pinned/snoozed/reminder | ✅ Backend + UI indicators |
| Due/expired/failed reminder | ⚠️ Backend handles; UI not surfaced |
| Network error | ✅ Retry buttons |
| Offline/reconnecting | ❌ |
| Deleted/archived/restricted record | ✅ `isActivityEntityAccessible` filters |
| Permission changes | ✅ Revalidated at reminder delivery |
| Large volumes | ✅ Cursor pagination, indexes |
| Long titles | ✅ `truncate` classes |
| Dark/light themes | ✅ Uses semantic tokens |

---

## 4. Reusable Infrastructure Summary

| Area | Reuse Strategy |
|------|----------------|
| Database schema | **Fully reuse** — extend with new event types via registry, no migrations needed for new events |
| Event registry | **Extend** — add definitions for all modules/events in brief |
| Scoring engine | **Reuse** — configurable weights, no hardcoded logic |
| Grouping logic | **Reuse** — integrate into feed transformation |
| Service layer | **Reuse** — `publishActivity()` called from modules, `getActivityFeed()` drives UI |
| API routes | **Reuse** — already support all needed filters/actions |
| UI components | **Enhance** — `RecentActivity` and `ActivityHistoryPage` are solid foundations |
| Cron/reminders | **Reuse** — delivery infrastructure complete |
| Auth/permissions | **Reuse** — `withCreatorApi`, ownership checks |

---

## 5. Implementation Plan

### Phase 1 — Event Registry Expansion (Week 1)
**Goal:** Register all event types from the brief that map to existing platform functionality.

**Tasks:**
1. Audit each module for actual event triggers (webhooks, service methods, database hooks)
2. Add `ActivityDefinition` entries to `registry.ts` for every validated event
3. Assign appropriate `basePriority`, `attention` flags, and `href` resolvers
4. Add missing modules to `ActivityModule` type and `entityTables` in service
5. Update `activityFilters` for UI filter menu

**Validation:** Only register events that have real triggers — no fake/placeholder events.

### Phase 2 — Event Publishing Integration (Week 1-2)
**Goal:** Wire `publishActivity()` calls into existing module workflows.

**Tasks:**
1. Identify service/files where business operations complete (e.g., `src/lib/services/quotes.ts`, gallery upload handlers, contract signing)
2. Call `publishActivity()` with appropriate `idempotencyKey` after successful operations
3. Use transactional outbox pattern where critical (payments, contracts)
4. Backfill historical events for existing records (via migration script, idempotent)

### Phase 3 — Intelligent Feed Enhancement (Week 2)
**Goal:** Apply scoring, grouping, and analytics in the feed.

**Tasks:**
1. Modify `getActivityFeed()` to:
   - Apply `scoreActivity()` and sort by score (secondary to pin/reminder/attention)
   - Apply `groupableEvents()` for grouping before pagination
   - Inject analytics summary events (see Phase 4)
2. Update `RecentActivity` component to render grouped items with expandable detail
3. Add "View all activity" link to full history page (already exists)

### Phase 4 — Analytics Summaries (Week 2-3)
**Goal:** Add meaningful analytics as occasional feed items.

**Tasks:**
1. Create analytics event types in registry (`module: "analytics"`, `actorType: "analytics"`)
2. Build background aggregation (Vercel Cron / Vercel Queues) for:
   - Portfolio visits/engagement (weekly/monthly)
   - Gallery download/favorite/selection counts
   - Client engagement milestones
3. Publish analytics events with `groupingKey` for deduplication per period
4. Add compact expandable preview in activity row

### Phase 5 — Contextual Actions & Reminders UX (Week 3)
**Goal:** Complete the action menu per brief.

**Tasks:**
1. Extend `RecentActivity` dropdown with:
   - Custom reminder date/time picker (reuse `Sheet`/`Dialog` components)
   - Full snooze presets (1 hour, later today, tomorrow, next week, custom)
   - Context-specific actions based on `module` + `eventType` (map in registry)
2. Add long-press / bottom-sheet support for mobile (use existing `Sheet` component)
3. Add swipe-to-dismiss with undo (CSS + touch handlers)
4. Implement "View all activity" full page enhancements (already solid)

### Phase 6 — Recent Access Automation (Week 3)
**Goal:** Automatic tracking without excessive duplication.

**Tasks:**
1. Create client-side hook (`useTrackRecentAccess`) called from layout/page components
2. Middleware/server-side tracking for server-rendered pages
3. Exclude admin routes, settings, auth pages via allowlist
4. Deduplication already handled by `recent_access` unique constraint

### Phase 7 — Responsive & iOS Polish (Week 3-4)
**Goal:** Meet all responsive/iOS requirements.

**Tasks:**
1. Verify 3-item mobile default, 5-item desktop
2. Add safe-area padding (`pb-safe`, `pt-safe` utilities)
3. Test long-press context menus on iOS Safari
4. Verify bottom-sheet reminders/filters use `Sheet` primitive
5. Ensure no horizontal overflow at any breakpoint
6. Keyboard accessibility audit (focus states, ARIA)

### Phase 8 — Performance Validation & Testing (Week 4)
**Goal:** Verify no dashboard regression.

**Tasks:**
1. Measure dashboard load before/after (Lighthouse, `Server-Timing` header)
2. Run `npm run design-system:check`, `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`
3. Write unit tests for scoring, grouping, deduplication
4. Integration tests for event publishing + feed retrieval
5. E2E tests for pin/snooze/remind/dismiss flows
6. Role-based permission tests

---

## 6. File Impact Map

### New Files
```
src/lib/activity/registry.ts          ← Extend with ~50 event definitions
src/lib/activity/analytics.ts         ← New: analytics aggregation & publishing
src/hooks/useTrackRecentAccess.ts     ← New: client-side access tracking
src/components/admin/ActivityRow.tsx  ← New: shared row component (grouped + single)
src/components/admin/ReminderPicker.tsx ← New: custom reminder date/time picker
```

### Modified Files
```
src/lib/activity/service.ts           ← Add scoring/grouping to feed, analytics publishing
src/app/api/activity/route.ts         ← Pass through grouping/scoring params
src/components/admin/RecentActivity.tsx ← Grouped rendering, mobile enhancements, action menu
src/app/admin/activity/page.tsx       ← Grouped rendering, analytics items
src/app/admin/page.tsx                ← No changes needed (RecentActivity already integrated)
Various module service files          ← Add publishActivity() calls
```

### Database
- **No new migrations required** — existing schema supports all planned features via `metadata` JSONB and `grouping_key`

---

## 7. Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Event publishing adds latency to critical paths | Medium | High | Use `publishActivity()` async/non-blocking; outbox pattern for payments/contracts |
| Grouping logic produces confusing UX | Medium | Medium | Start conservative (only group same entity+actor within 10min); user testing |
| Analytics cron fails silently | Low | Medium | Add monitoring/alerting on cron endpoint; structured logging |
| Mobile gestures conflict with browser | Low | High | Swipe-to-dismiss as enhancement only; always provide menu fallback |
| Backfill creates duplicate events | Low | High | Use idempotency keys matching existing pattern; dry-run first |

---

## 8. Success Criteria (from Brief)

| Criterion | Current Status | Target |
|-----------|----------------|--------|
| Recent appears as first functional dashboard section | ✅ | ✅ |
| Existing dashboard functionality intact | ✅ | ✅ |
| Interface follows design system | ✅ | ✅ |
| Activity from real business operations | ⚠️ 7 modules only `created` | All modules, all events |
| All modules integrate via shared infrastructure | ✅ Registry/service/API exist | All modules publishing |
| Clicking opens correct destination | ✅ | ✅ |
| Pins/read/dismiss persist | ✅ | ✅ |
| Reminders scheduled & delivered | ✅ Cron + email | ✅ With presets & custom |
| Snoozed items resurface | ✅ Backend | ✅ UI presets |
| Duplicate events prevented | ✅ Idempotency keys | ✅ |
| Related activity grouped | ❌ Logic exists, not used | ✅ In feed |
| Analytics summaries use real data | ❌ | ✅ |
| Recently accessed tracked | ⚠️ Manual only | ✅ Automatic |
| Personal prefs don't affect others | ✅ Per-user state | ✅ |
| Workspace/record permissions enforced | ✅ | ✅ |
| Desktop/tablet/mobile layouts work | ⚠️ Basic responsive | ✅ Full spec |
| Both themes supported | ✅ | ✅ |
| Keyboard/touch accessible | ⚠️ Basic | ✅ Full audit |
| No material perf regression | TBD | ✅ Measured |
| No unnecessary deps | ✅ | ✅ |
| Tests/lint/typecheck/build pass | TBD | ✅ |

---

## 9. Recommended Next Steps

1. **Approve this audit and plan** — confirm scope and priority
2. **Begin Phase 1** — expand event registry with validated event types
3. **Parallel track** — set up analytics aggregation infrastructure (Vercel Cron/Queues)
4. **Coordinate with module owners** — identify exact publish points in each service

---

## 10. Appendix: Current Event Registry (for reference)

```typescript
// Current definitions (7 modules × 1 event each)
clients: created
projects: created
galleries: created
quotes: created
invoices: created
payments: created
contracts: created
```

**Target:** ~50+ definitions across 13 modules per brief specifications.
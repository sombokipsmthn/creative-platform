# KIPSMTHN Design System

The permanent visual reference is the repository's verified shadcn/ui configuration in `components.json` (`maia`, stone base, CSS variables) together with the official [shadcn/ui component documentation](https://ui.shadcn.com/docs/components). No separate Shade CN preset identifier is present in the repository; do not invent or substitute one. KIPSMTHN keeps its brand content and media treatments, but shared product UI follows shadcn/ui's component language.

## Sources of truth

- **Tokens and global behavior:** `src/app/globals.css`
- **Shared components:** `src/components/ui/`, with lowercase filenames authoritative and no case-only duplicate primitive files
- **Class utility:** `src/lib/utils.ts` and its `cn` export
- **Component configuration:** `components.json`
- **Repository enforcement:** `AGENTS.md`, `scripts/check-design-system.mjs`, and CI

Semantic CSS variables define backgrounds, foregrounds, cards, popovers, primary and secondary actions, muted surfaces, accent states, destructive states, borders, inputs, focus rings, charts, sidebar surfaces, radius, and typography. The `.dark` class provides the dark theme. Components consume these tokens through shadcn-compatible Tailwind utilities such as `bg-background`, `text-foreground`, `bg-card`, `border-border`, `ring-ring`, and `text-muted-foreground`.

## Component conventions

Use the existing component before adding a primitive. Shared components use Radix primitives where interaction requires them, `class-variance-authority` for variants, `cn` for class composition, and the installed Phosphor/Lucide icon sets. Preserve public props and behavior when replacing styling. Application-specific media, gallery, document, chart, print, and layout styles may remain outside the shared primitives when they do not redefine global tokens.

## Shared page foundations

- `src/components/ui/AdminPageHeader.tsx` is the adaptive creator-workspace page header. Legacy `src/components/admin/PageHeader.tsx` is a compatibility adapter only; use the canonical header for new pages.
- `src/components/admin/StatCards.tsx` is the shared responsive metric grid. It stacks at narrow phone widths, then moves to two columns and the requested desktop count.
- `src/components/admin/AdminResourceToolbar.tsx` is the canonical search/filter/action toolbar. `AdminListToolbar` remains an adapter for its legacy prop shape. Avoid adding another list toolbar.
- `src/components/ui/tabs.tsx` supplies shared horizontal/scrollable tabs and `src/components/ui/sheet.tsx` is the navigation/drawer primitive. Feature navigation may supply its own labels and active-state model.
- `src/components/ui/dialog.tsx` is the shared dialog; use its `scrollable` option for long forms. Dialog/sheet touch close controls use coarse-pointer sizing.
- `src/components/admin/AdminDataTable.tsx` is the shared data-resource table/list foundation with mobile-card support, while `src/components/ui/table.tsx` supplies semantic table elements for custom tabular presentations.
- `src/components/ui/MediaImage.tsx` owns the shared responsive image frame consumed by image and media cards. Video playback remains in `VideoPlayer`.

### Mobile workspace patterns

- The authenticated workspace shell keeps a compact fixed bottom bar for Dashboard, Projects, Clients, and Galleries on phones and tablets. `More` opens the existing grouped navigation sheet so secondary routes, profile/settings, and deep links remain available without changing permissions.
- Workspace content reserves bottom safe-area space while the mobile bar is present. The desktop fixed sidebar remains the wide-screen navigation.
- Resource lists prefer `AdminDataTable` mobile cards when the domain supplies a summary renderer; data that requires comparison keeps its semantic table in a bounded horizontal-scroll region.
- Keep the page-level primary action in `AdminPageHeader`; forms should fit the dialog viewport, scroll within the dialog, and keep primary controls reachable.

## Documented exceptions

- **Calendar month/week grid:** `src/app/admin/calendar/page.tsx` keeps a minimum-width calendar canvas inside a horizontal scroll container. Seven day columns are not converted into a stacked data table because that would change calendar scanning and interaction behavior; agenda mode is the narrow-screen list alternative.
- **Gallery workspace and client gallery viewers:** media-first canvas, thumbnails, collection controls, full-screen viewing, and editing are specialized. Their grid density and viewer controls remain domain-owned while using shared tokens, tabs, dialogs, image/video primitives where appropriate.
- **Gallery editing controls:** keep Add media next to its set destination, show upload progress in a compact expandable queue, and reveal bulk actions on selection. Keep set order editing separate from browsing. The Design tab uses a persistent preview with a collapsible desktop inspector and a phone sheet.
- **Creator gallery index:** use a single link per cover and caption, a 4:3 cover frame, and a caption with the gallery name, media count, and publication status. Keep creation and filters in the page header and toolbar. Place gallery management actions in the opened workspace.
- **Quotes, invoices, and contracts:** customer-facing documents retain print-oriented page geometry and line-item layouts. Their document structure is not forced into the generic admin data table.
- **Public marketing site:** public headers and editorial layouts remain distinct from the authenticated workspace header to preserve the public-site/workspace separation.
- **Settings navigation:** the dense settings category strip remains horizontally scrollable on phones; the shared tabs primitives provide the behavior and semantic theme tokens.

Legacy token definitions were consolidated into `src/app/globals.css`; do not restore `src/components/ui/design-tokens.css` or create another token stylesheet.

Canonical components currently include Button, Input, Textarea, Label, Select, Checkbox where present, Radio Group where present, Switch where present, Card, Badge, Separator, Skeleton, Alert, Dialog, Sheet, Dropdown Menu, Popover where present, Tooltip where present, Tabs, Table, Form-related components where present, Breadcrumb where present, Avatar, Progress, and calendar/date-picker components where existing workflows require them.

Use `@/components/ui/<lowercase-name>` in new code. Do not create case-only duplicate primitive files; domain-specific components may use descriptive uppercase filenames.

## Rules

1. Do not add a competing component library or a second token namespace.
2. Do not define global colors, typography, radii, shadows, or focus behavior in page components.
3. Do not copy old styling from branches, worktrees, backup files, generated templates, or historical docs.
4. Prefer semantic tokens and canonical primitives over raw repeated visual definitions.
5. Keep domain-specific gallery image treatments, charts, print styles, and media layout styles when they do not conflict with shared UI behavior.
6. Preserve Better Auth, Drizzle, route structure, form behavior, validation, and business workflows.
7. Use only verified semantic theme tokens. Never add purple, violet, legacy template branding, or hardcoded theme colors to product UI.
8. Preserve historical and security documentation unless it exclusively describes discarded presentation work.
9. Run `npm run design-system:check`, lint, TypeScript, tests, and the production build before committing.
10. Update this document when the canonical tokens or shared component conventions change.

## Phone layouts and iOS web capability status

Use the shared Dialog with `scrollable` for content that can exceed a short viewport. Keep full-screen media viewers and editors in control of their own layout and scrolling. The root viewport opts into `viewport-fit=cover`; fixed workspace bars and sheets apply safe-area padding. Form controls use a mobile text-size floor and `MobileKeyboardAware` uses `visualViewport` when the browser exposes it, falling back to ordinary document scrolling otherwise. Coarse-pointer controls target 44 CSS pixels where practical; focus indicators remain visible. Reduced-motion preference disables smooth scrolling and reduces CSS animation duration.

Capability review (web/PWA only; not a native-app claim):
- **Manifest/installability:** `/manifest.json` is linked and declares standalone display, any orientation, and PNG app icons. Browser installability is not guaranteed by manifest presence and still requires target browser/hosting verification.
- **Share sheet:** `shareUrl` feature-detects Web Share, then secure-context clipboard; otherwise callers offer an address-bar/manual fallback. Share sheet availability is browser/device dependent.
- **Camera/files:** media forms use browser file inputs with accepted file types. No direct camera API integration was found; mobile browsers may offer camera sources through the file picker.
- **Notifications:** app preference storage is present for email/in-app settings, but no browser push permission/service-worker subscription flow is implemented.
- **Offline:** no service worker or offline cache is present; offline use is unsupported rather than claimed ready.
- **Video:** public portfolio and gallery video elements use controls, poster/metadata hints where available, and `playsInline`; actual iOS Safari playback/network behavior still needs device verification.
- **Device evidence:** Playwright viewport/orientation simulations are not Safari or VoiceOver tests. The available iPhone simulator launch produced a blank page at the loopback URL; iPad Simulator could not be used for this run. No installed-web-app, VoiceOver, or real-device keyboard test is claimed.

No native iOS project or bridge was added. Native packaging requires a separate product decision.

## Automated versus review checks

`npm run design-system:check` verifies the token declarations, canonical lowercase component set, uppercase compatibility exports, duplicate primitive files, competing UI package imports, obsolete global stylesheet imports, hardcoded theme colors in admin/shared components, and legacy class usage in admin. ESLint, TypeScript, tests, and the build catch implementation regressions. Reviewers must still inspect representative marketing, dashboard, admin, and client portal screens in light and dark themes, including keyboard focus and responsive layouts; the repository does not claim automated visual protection.

## Product typography and consistency

- Keep font family, weight, size, line height, and letter spacing consistent across page titles, section headings, body copy, labels, metadata, tables, and controls.
- Do not introduce monospace typography into the product UI. Use the font and typography tokens already established by the app.
- Keep spacing, radii, borders, shadows, icon sizes, and control heights consistent through global tokens and shared primitives rather than one-off page styles.
- Styling-only requests must preserve handlers, data fetching, filter behavior, forms, permissions, calendar behavior, and business logic.
- For the current authoritative product requirements and documentation precedence, see [Project Handbook](./PROJECT-HANDBOOK.md) and [Documentation Index](./DOCUMENTATION-INDEX.md).

# Changelog

## Platform loading improvements — 2026-12-01

- Updated Next.js to 16.4.6 to clear the reported framework advisories and declared the tooling already used by the lint and Cloudflare configuration files. The lockfile resolves the shared Better Fetch peer at 1.3.3 and uses TypeScript 6.0.3 for the build checks.

- Public Work uses published projects and resilient cover tiles. Equipment renders its shell before loading paginated results and retains the inquiry kit across searches.
- Creator navigation reuses a lightweight account-scoped summary. Dashboard totals and trends, payment results and form lookups, and individual settings tabs load independently.
- Client galleries load photos in batches after the existing access check. Media is streamed with byte-range support, and video players mount after interaction.


## Documentation consolidation — 2026-10-21

- Added `docs/PROJECT-HANDBOOK.md` as the canonical consolidated reference for product decisions, Better Auth, database safety, UI consistency, current requirements, and agent workflow.
- Added `docs/DOCUMENTATION-INDEX.md` to direct contributors to the active source of truth and specialist docs.
- Aligned the README, product/implementation specs, agent guidance, API reference, design system, and demo-account guide with the consolidated decisions.
- Marked historical summaries and destructive data-reset plans as historical evidence, not live status or authorization.
- Documented the requested port policy (Next.js on 3000; other resources on separate ports) as a requirement that must be verified against scripts before being reported as implemented.

# Changelog

All notable changes to the KIPSMTHN Creative Platform will be documented in this file.

## Product modularization direction — 2026-11-05

- Recorded the shared Core plus Creative Intelligence, Operations, and Financial Intelligence product model in the Project Handbook and product specification.
- Defined module responsibilities, including Contracts under Operations with monetary-term integration into Financial Intelligence.
- Documented shared client/project records, end-to-end workflows, server-side entitlement principles, historical-data access after subscription expiry, and modularization audit guardrails.
- Marked the model as planned product direction; pricing, tiers, limits, trials, billing provider, and detailed upgrade/downgrade behavior remain undecided. No application code or database schema changed.

## [2.0.0] - 2026-09-02

### Added

#### Design System

- **Centralized CSS tokens** in `src/app/globals.css`
  - Color system with light/dark mode support
  - Spacing scale (4px to 64px)
  - Border radius scale (6px to 30px)
  - Typography scale (12px to 60px)
  - Shadow/elevation tokens
- **Semantic CSS classes** for consistent UI:
  - `.ui-card`, `.ui-card-interactive`, `.ui-stat-card`
  - `.ui-button`, `.ui-button-primary`, `.ui-button-secondary`
  - `.ui-input`, `.ui-select`, `.ui-textarea`, `.ui-label`
  - `.ui-table`, `.ui-table-container`, `.ui-table-header`
  - `.ui-badge`, `.ui-status-badge` with status variants
  - `.ui-page-title`, `.ui-section-title`, `.ui-meta`, `.ui-eyebrow`
  - `.ui-card-grid`, `.ui-card-grid-2`, `.ui-card-grid-3`, `.ui-card-grid-4`
  - `.ui-empty-state`, `.ui-skeleton`, `.ui-divider`
- **Public site classes**:
  - `.public-card`, `.public-feature-card`, `.public-hero`

### Changed

#### Admin Dashboard (`src/app/admin/dashboard/page.tsx`)

- Replaced hardcoded card styles with `.ui-card` and `.ui-stat-card`
- Standardized panel components with `.ui-section-title` and `.ui-eyebrow`
- Unified button styling with `.ui-button` variants
- Improved spacing consistency throughout

#### Clients Page (`src/app/admin/clients/page.tsx`)

- Applied `.ui-card` and `.ui-card-interactive` for client cards
- Standardized form inputs with `.ui-input`, `.ui-select`, `.ui-label`
- Unified status badges with `.ui-status-badge`

#### Projects/Galleries Page (`src/app/admin/projects/page.tsx`)

- Replaced hardcoded gallery card styles with `.ui-card`
- Applied `.ui-image-container` and `.ui-aspect-*` utilities
- Standardized action buttons with `.ui-button`

#### Invoices Page (`src/app/admin/invoices/page.tsx`)

- Implemented `.ui-table-container` and `.ui-table` for invoice listing
- Applied `.ui-stat-card` for summary metrics
- Unified filter bar with `.ui-input` and `.ui-select`

#### Quotes Page (`src/app/admin/quotes/page.tsx`)

- Applied `.ui-table-container` for quotes listing
- Standardized status badges with `.ui-status-badge`
- Used `.ui-stat-card` for quote metrics

#### Expenses Page (`src/app/admin/expenses/page.tsx`)

- Implemented `.ui-stat-card` for expense metrics
- Applied `.ui-card` for receipt entries
- Standardized form inputs with semantic classes

#### Settings Page (`src/app/admin/settings/page.tsx`)

- Unified settings sections with `.ui-card`
- Standardized form controls with `.ui-input`, `.ui-select`
- Applied consistent tab navigation styling

#### Public Pages

- **Home** (`src/app/page.tsx`): Applied `.public-hero`, `.public-card`, `.page-shell`
- **About** (`src/app/about/page.tsx`): Standardized profile cards
- **Work** (`src/app/work/page.tsx`): Applied `.ui-card-grid` for portfolio
- **Services** (`src/app/services/page.tsx`): Unified service modules
- **Contact** (`src/app/contact/page.tsx`): Standardized contact cards

### Documentation

- Added `DESIGN_SYSTEM.md` - Complete design system documentation
- Updated `README.md` - Added design system section
- Created `CHANGELOG.md` - This file

### Technical

- Created `next.config.js` - Next.js configuration file
- Maintained backward compatibility with existing `btn-*` classes

## [1.0.0] - Previous Version

Initial platform release with:

- Basic CRUD operations for clients, quotes, invoices
- Client gallery system
- Equipment management
- Authentication with Better Auth
- Database with Drizzle ORM

# Architecture

> Phase 1 planning document. Status: **Draft — waiting for approval**.
> Last updated: 2026-12-19.

## 1. System overview

```mermaid
flowchart LR
  subgraph Browser["Browser (Vercel)"]
    IP["Internal Panel /app"]
    CP["Client Portal /portal"]
    PP["Public Proposal /p/:token"]
  end

  subgraph Supabase["Supabase"]
    AU["Auth"]
    DB[("Postgres + RLS")]
    ST["Storage (private buckets)"]
    RT["Realtime (notifications)"]
    EF["Edge Functions (invite, email, cron, sync)"]
  end

  IP --> AU
  CP --> AU
  IP -->|"supabase-js (anon key + JWT)"| DB
  CP -->|"portal views + RPC"| DB
  PP -->|"token RPC only"| DB
  IP --> ST
  CP --> ST
  IP <--> RT
  EF --> DB
  EF --> ST
  EF --> MAIL["Email provider"]
  EF --> EXT["Integrations (calendar, ads, social)"]
```

Principles:
- One web app (Vite SPA). Three entry shells: internal panel, client portal, public proposal page.
- The browser talks to Supabase with the anon key and the user's JWT. RLS decides access.
- Edge Functions use the service-role key and check the caller first.
- Types come from the database (`database.ts`) so table and RPC signatures are checked by TypeScript.

## 2. Frontend architecture

### 2.1 Layers

| Layer | Lives in | Does |
| --- | --- | --- |
| App shell | `src/app` | Router, providers, layouts, route guards, error boundary |
| UI kit | `src/components/ui`, `src/components/shared`, `src/components/layout` | shadcn primitives on the glass theme; shared composites |
| Feature modules | `src/features/<module>` | Pages, components, hooks, schemas, API functions for one module |
| Data access | `src/lib/supabase.ts`, `src/features/*/api.ts` | Typed Supabase calls. No query logic in components. |
| Server state | `src/lib/queryClient.ts`, feature `use*.ts` hooks | TanStack Query queries and mutations, cache keys |
| Permissions | `src/lib/permissions.ts` | `usePermission(key)`, `<Can permission="...">` for UI only |
| Forms | `react-hook-form` + `zod` | Schemas in feature `schemas.ts`, shared fields in `src/lib/validation.ts` |
| Errors | `src/lib/errors.ts` | Normalize errors, map DB error codes to short messages, toast + log |
| Styling | `src/styles/*.css`, Tailwind config | Tokens, glass utilities, ambient background |
| Types | `src/types/database.ts`, `src/types/models.ts` | Generated DB types plus app-level types |

### 2.2 Data flow for a typical page

1. Route matched in the data router. `RequireAuth` and `RequirePermission` run.
2. Page component calls feature hook (for example `useLeads(filters)`).
3. Hook calls TanStack Query with a cache key `['leads', orgId, filters]`.
4. Query function calls Supabase `.from('leads').select(...)` with typed return.
5. On mutation: call RPC or table write, then invalidate related keys and toast the result.
6. `QueryState` shows loading, empty, error, or content.
7. Permission for buttons comes from `usePermission`; the DB still enforces.

### 2.3 Conventions

- Feature folder owns its pages, components, hooks, API, schemas, and types (local).
- Cross-feature imports go through feature `index.ts` barrel only.
- No feature imports another feature's internal file. Shared things move to `components/shared` or `lib`.
- One Supabase client for the app: `src/lib/supabase.ts`.
- Query keys: `['module', 'list'|'detail', orgId, ...]`. Invalidate by module prefix.
- Errors: `handleError(error)` maps codes (`23505` unique, `42501` RLS, `P0001` business rule message) to a short message. Details log in dev only.
- Loading: skeleton blocks, not spinners on full pages. Empty: `EmptyState` with one clear next action. Error: `ErrorState` with retry.
- All lists use `DataTable` (sort, filter, pagination) with a mobile card fallback below `md`.
- All money uses one `formatCurrency` helper with org currency. All dates use `formatDate` with org timezone.

### 2.4 Route map

| Path | Access | Page |
| --- | --- | --- |
| `/login` | public | Sign in |
| `/forgot-password` | public | Request reset |
| `/reset-password` | token | Set new password |
| `/accept-invite` | token | Accept invite, set password, join |
| `/no-access` | signed-in | Account has no active membership |
| `/p/:token` | public token | Public proposal view + accept/reject |
| `/app` | internal | Redirect to `/app/dashboard` |
| `/app/dashboard` | `dashboard.view` | Main Dashboard |
| `/app/analytics` | `analytics.view` | Business Analytics |
| `/app/sales/dashboard` | `pipeline.view` | Sales Dashboard |
| `/app/sales/leads`, `/app/sales/leads/:id` | `leads.view` | Leads list and detail |
| `/app/sales/pipeline` | `pipeline.view` | Sales Pipeline (kanban) |
| `/app/sales/follow-ups` | `followups.view` | Follow-ups |
| `/app/sales/meetings` | `meetings.view` | Meetings |
| `/app/sales/proposals`, `/app/sales/proposals/:id` | `proposals.view` | Proposals |
| `/app/clients/all`, `/app/clients/active`, `/app/clients/inactive` | `clients.view` | Client lists |
| `/app/clients/:id` | `clients.view` | Client detail (tabs) |
| `/app/clients/feedback`, `/app/clients/agreements` | `feedback.view`, `agreements.view` | Feedback, Agreements |
| `/app/services/catalog`, `/app/services/packages`, `/app/services/subscriptions` | `services.view`, `subscriptions.view` | Services |
| `/app/operations/projects`, `/app/operations/projects/:id` | `projects.view` | Projects, project detail |
| `/app/operations/tasks` | `tasks.view` | Tasks |
| `/app/operations/calendar` | `calendar.view` | Calendar |
| `/app/operations/documents` | `documents.view` | Documents |
| `/app/operations/deliverables` | `tasks.view` | Deliverables |
| `/app/operations/approvals` | `projects.view` | Approvals |
| `/app/marketing/seo`, `/social`, `/ads`, `/content`, `/performance` | `seo.view`, `social.view`, `ads.view`, `content.view`, `performance.view` | Marketing pages |
| `/app/finance/dashboard`, `/invoices`, `/invoices/:id`, `/transactions`, `/payments`, `/expenses`, `/reports` | `finance.view` or sub-keys | Finance pages |
| `/app/team/employees`, `/departments`, `/workload`, `/performance` | `team.view` or `team.workload.view`, `team.performance.view` | Team pages |
| `/app/system/notifications` | signed-in | Notifications |
| `/app/system/activity-logs` | `system.activity.view` | Activity Logs |
| `/app/system/integrations` | `system.integrations.manage` | Integrations |
| `/app/system/settings` | `system.settings.manage` | Settings (tabs: Organization, Profile, Security) |
| `/app/system/permissions` | `system.permissions.manage` | User Permissions |
| `/app/profile` | signed-in | Own profile |
| `/portal` | portal user | Redirect to `/portal/dashboard` |
| `/portal/dashboard` | portal user | Client Dashboard |
| `/portal/projects`, `/portal/projects/:id` | portal user | Projects, progress |
| `/portal/deliverables` | portal user | Deliverables (approve/request changes) |
| `/portal/documents` | portal user | Documents (client-visible) |
| `/portal/invoices`, `/portal/invoices/:id` | portal user | Invoices |
| `/portal/payments` | portal user | Payments |
| `/portal/approvals` | portal user | Approvals |
| `/portal/support`, `/portal/support/:id` | portal user | Support requests |
| `/portal/feedback` | portal user | Send feedback |
| `*` | public | 404 page |

### 2.5 Folder structure

```
crm-code/
├─ PROJECT_CONTEXT.md
├─ ARCHITECTURE.md
├─ DATABASE_SCHEMA.md
├─ SECURITY.md
├─ DEVELOPMENT_ROADMAP.md
├─ TESTING.md
├─ TEST_REPORT.md
├─ README.md                  (Phase 13)
├─ .env.example
├─ .gitignore
├─ .nvmrc
├─ index.html
├─ package.json
├─ vite.config.ts
├─ tailwind.config.ts
├─ components.json            (shadcn)
├─ playwright.config.ts
├─ vitest.config.ts
├─ vercel.json                (SPA rewrite)
├─ public/
├─ supabase/
│  ├─ config.toml
│  ├─ migrations/
│  │  ├─ 0001_foundation.sql
│  │  └─ ... (see DATABASE_SCHEMA.md section 13)
│  ├─ functions/
│  │  ├─ invite-user/
│  │  ├─ send-email/
│  │  ├─ notify/
│  │  ├─ reminders/
│  │  ├─ billing-jobs/
│  │  └─ integration-sync/
│  ├─ tests/                  (pgTAP RLS and RPC tests)
│  └─ seed.sql
├─ e2e/                       (Playwright specs per module)
└─ src/
   ├─ main.tsx
   ├─ app/
   │  ├─ router.tsx
   │  ├─ providers.tsx
   │  ├─ guards.tsx           (RequireAuth, RequirePermission, RequirePortal)
   │  ├─ layouts/
   │  │  ├─ AppLayout.tsx     (sidebar, top bar, outlet)
   │  │  ├─ PortalLayout.tsx
   │  │  └─ AuthLayout.tsx
   │  └─ ErrorBoundary.tsx
   ├─ components/
   │  ├─ ui/                  (shadcn primitives)
   │  ├─ layout/              (Sidebar, TopBar, UserMenu, ThemeToggle, NotificationBell)
   │  └─ shared/              (PageHeader, QueryState, EmptyState, ErrorState, DataTable,
   │                           StatCard, FormField, ConfirmDialog, DetailDrawer, KanbanBoard,
   │                           ChartCard, StatusPill, FilterBar, DateRangeSwitch, Tabs, Timeline)
   ├─ features/
   │  ├─ auth/
   │  ├─ dashboard/
   │  ├─ analytics/
   │  ├─ leads/
   │  ├─ follow-ups/
   │  ├─ meetings/
   │  ├─ pipeline/
   │  ├─ proposals/
   │  ├─ clients/
   │  ├─ services/
   │  ├─ projects/
   │  ├─ tasks/
   │  ├─ calendar/
   │  ├─ documents/
   │  ├─ marketing/
   │  ├─ finance/
   │  ├─ team/
   │  ├─ system/
   │  └─ portal/
   ├─ lib/
   │  ├─ supabase.ts
   │  ├─ queryClient.ts
   │  ├─ errors.ts
   │  ├─ permissions.ts
   │  ├─ validation.ts
   │  ├─ format.ts
   │  ├─ dates.ts
   │  └─ cn.ts
   ├─ hooks/                   (useSession, useOrg, usePermission, useMediaQuery)
   ├─ types/
   │  ├─ database.ts           (generated)
   │  └─ models.ts
   └─ styles/
      ├─ globals.css
      └─ glass.css
```

## 3. Module dependency map

```mermaid
flowchart TD
  AUTH[auth] --> CORE[org, session, permissions]
  SHELL[app shell] --> CORE
  DASH[dashboard] --> LEADS
  DASH --> CLIENTS
  DASH --> PROJECTS
  DASH --> FINANCE
  DASH --> TASKS
  DASH --> MARKETING
  ANALYTICS[analytics] --> FINANCE
  ANALYTICS --> LEADS
  ANALYTICS --> CLIENTS
  ANALYTICS --> MARKETING
  LEADS --> CORE
  FOLLOW[follow-ups] --> LEADS
  FOLLOW --> CLIENTS
  MEET[meetings] --> LEADS
  MEET --> CLIENTS
  MEET --> PROJECTS
  PIPE[pipeline] --> LEADS
  PIPE --> CLIENTS
  PROP[proposals] --> PIPE
  PROP --> SERVICES
  CLIENTS --> LEADS
  CLIENTS --> DOCS[documents]
  SERVICES --> CORE
  PROJECTS --> CLIENTS
  PROJECTS --> SERVICES
  PROJECTS --> DOCS
  TASKS --> PROJECTS
  CAL[calendar] --> MEET
  CAL --> TASKS
  CAL --> PROJECTS
  CAL --> MARKETING
  DELIV[deliverables/approvals] --> PROJECTS
  DELIV --> DOCS
  MARKETING --> CLIENTS
  MARKETING --> PROJECTS
  FINANCE --> CLIENTS
  FINANCE --> PROJECTS
  FINANCE --> SERVICES
  FINANCE --> DOCS
  TEAM --> CORE
  SYSTEM[system] --> CORE
  PORTAL[portal] --> CORE
```

Read the arrows as "depends on". The portal feature talks only to portal views and portal RPCs.

## 4. Backend architecture

### 4.1 Database

- Postgres schema `public` for app tables. Schema `private` for helper functions. `auth` and `storage` belong to Supabase.
- All access controlled by RLS. See `SECURITY.md`.
- Direct table reads/writes from the client for simple CRUD. Business rules in RPCs and triggers.
- RPCs (all `security definer` with fixed `search_path`, and they re-check the caller):

| RPC | Phase | Purpose |
| --- | --- | --- |
| `convert_lead_to_client` | 5 | Atomic lead conversion. See `DATABASE_SCHEMA.md` 12.1. |
| `send_proposal(p_proposal_id)` | 6 | Set status sent, token, expiry |
| `get_public_proposal(p_token)` | 6 | Public read-only view |
| `respond_public_proposal(p_token, p_decision, p_note, p_name, p_email)` | 6 | Public accept/reject |
| `accept_proposal_internal(...)` | 6 | Mark accepted from internal panel (record of a signed deal) |
| `respond_deliverable(...)` | 11 | Portal approve / request changes |
| `decide_approval(...)` | 11 | Portal approve / reject |
| `portal_create_support_request(...)` | 11 | Portal support request create |
| `portal_reply_support_request(...)` | 11 | Portal reply |
| `mark_notifications_read(...)` | 3 | Mark one or all read |
| `invite_member(...)` | 3 | Calls Edge Function wrapper or writes invite record |
| `get_dashboard_summary(p_org_id, p_range)` | 13 | Aggregated dashboard data in one call |
| `get_analytics_summary(p_org_id, p_range)` | 13 | Analytics aggregates |
| `get_team_workload(p_org_id)` | 13 | Open tasks per member |

- Views: `portal_*` views (Phase 11), finance summary views (Phase 9), workload and performance views (Phase 13). All `security_invoker`.
- Triggers: numbering, `updated_at`, payment → invoice → ledger, expense approve → ledger, deal stage history, lead status activity, audit log, notifications. See `DATABASE_SCHEMA.md` section 10.

### 4.2 Edge Functions

| Function | Trigger | Does |
| --- | --- | --- |
| `invite-user` | Authenticated call from Team or Client page | Checks caller permission, creates auth user via admin API, sends invite email, creates member or client_user link |
| `send-email` | Authenticated call or internal call | Renders template and sends via email provider. Provider key in function secrets. |
| `notify` | Called by app or DB webhook | Creates in-app notification rows and optionally email |
| `reminders` | Cron (for example every 15 minutes) | Due follow-ups, meetings soon, tasks due soon → notifications/emails |
| `billing-jobs` | Cron (daily) | Subscription next billing date, recurring invoice drafts, overdue invoice notices, proposal expiry |
| `integration-sync` | Manual button or cron | Pull ad metrics / rankings / social metrics when connected |

Shared code for functions lives in `supabase/functions/_shared/` (auth check, permission check, response helpers). Functions return JSON with a clear error code. They never return secrets.

### 4.3 Storage

Three buckets: `avatars` (public), `documents` (private), `receipts` (private). Path patterns and policies are in `DATABASE_SCHEMA.md` section 14. The client uploads directly with a signed or user-scoped token; policies check the path and the database row. Reads use signed URLs.

### 4.4 Realtime

- Supabase Realtime on `notifications` for the current user (badge and toast).
- Optional: realtime refresh for pipeline board and task board (subscribe to table changes filtered by `organization_id`, invalidate query cache). Polling fallback (30 s) if Realtime is off.

### 4.5 Jobs and scheduled work (Phase 12)

- Cron via Supabase `pg_cron` or Vercel Cron calling Edge Functions. Prefer Supabase `pg_cron` + `pg_net` so one platform owns the schedule.
- Idempotent jobs: each run checks a marker row or uses `last_run_at` so a retry does not double-post.

## 5. UI strategy — "Aurora Glass"

### 5.1 Visual direction

- **Canvas:** soft ambient gradient (indigo → violet → teal tints) behind a light or dark background. No hard lines.
- **Surfaces:** glass slabs — translucent fill, 1px light border, soft inner highlight, backdrop blur. One large slab per page with tinted inner cards (from Liquid Glass Dashboard v2).
- **Fallback:** when blur is not supported or `prefers-reduced-transparency` is set, the same tokens resolve to solid colors with the same contrast.
- **Color:** primary indigo/violet; semantic success, warning, danger, info; muted gray for secondary text. All text meets WCAG AA contrast on glass.
- **Type:** Inter (self-hosted via `@fontsource/inter`), 14–16px body, tight headings, `tabular-nums` for all KPI numbers and table amounts.
- **Motion:** Framer Motion for card enter, drawer slide, number count-up on first load, kanban drag. Respects `prefers-reduced-motion`. No looping animation.
- **Density:** compact cards and tables for daily work. Dashboard uses a 12-column grid that collapses to one column on mobile.
- **Data display:** `StatusPill` with soft tinted backgrounds, `StatCard` with label, value, delta, and optional sparkline, `ChartCard` with title, range switch, and chart.

### 5.2 Theme tokens (draft)

| Token | Light | Dark |
| --- | --- | --- |
| `--bg-canvas` | `#eef0ff` gradient to `#f7f4ff` | `#0b0d1a` gradient to `#121028` |
| `--glass-bg` | `rgba(255,255,255,0.62)` | `rgba(22,24,44,0.55)` |
| `--glass-border` | `rgba(255,255,255,0.75)` | `rgba(255,255,255,0.10)` |
| `--glass-blur` | `20px` (user adjustable 0–32px) | same |
| `--primary` | `#5b5bf5` | `#8b8bff` |
| `--text` | `#14152b` | `#f1f2ff` |
| `--muted` | `#5a5d7a` | `#a6a9c8` |
| `--radius` | `16px` cards, `12px` controls | same |

Exact values are tuned in Phase 2 with contrast checks.

### 5.3 Component inventory

| Component | Purpose | Reference pattern |
| --- | --- | --- |
| `GlassPanel` | Base glass surface with fallback | Liquid Glass v2 |
| `StatCard` | KPI with delta and sparkline | Finance Workspace, ATLAS |
| `ChartCard` | Chart + title + range switch | Corbel, Finance Workspace |
| `DataTable` | Sort, filter, paginate, row actions, mobile cards | ATLAS recent activity table, CRM Hub |
| `KanbanBoard` | Deal and task boards, drag with @dnd-kit | Pipeline design, new |
| `DetailDrawer` | Quick view/edit without leaving list | shadcn Sheet |
| `PageHeader` | Title, breadcrumb, actions | all |
| `QueryState` | Loading / empty / error switch | all |
| `FilterBar` + `DateRangeSwitch` | Segmented filters, 7/30/90/custom | CRM Hub, ATLAS |
| `StatusPill` | Colored status chip | ATLAS |
| `GoalGauge` | Target progress | Corbel |
| `Heatmap` | Activity or posting density | Corbel |
| `Timeline` | Lead and client activity history | CRM Hub |
| `FormField` | Label, input, error, help text | all |
| `ConfirmDialog` | Destructive and conversion confirm | all |
| `PortalCard` | Simple portal summary card | Portal design |

### 5.4 How we use the references

All references are MIT licensed. We adapt layout and visual patterns with our own code, Recharts, Tailwind, and Framer Motion. We do not install their packages (GSAP, d3-geo, CLI) and do not copy their code or assets. A short attribution note goes in `README.md` at Phase 13.

| Reference | Reused pattern | Where it lands |
| --- | --- | --- |
| Liquid Glass Dashboard v2 | Large glass slab, tinted inner cards, frost slider in settings, light/dark | App shell, Settings → Appearance |
| Finance Dashboard Workspace | KPI row with sparklines, money flow, expense breakdown, quick actions | Finance dashboard, Main dashboard |
| Corbel Sales Dashboard | Revenue chart, goal gauge, heatmap, palette switch | Sales dashboard, Business Analytics |
| Glassy Dashboard Preview (ATLAS) | Sidebar groups, range switch, compare cards, recent activity table, approvals card | Main dashboard, Leads and Clients lists, Approvals |
| Client Management Hub | Segmented lists, client cards, agreement progress, source breakdown | Leads, Clients All/Active/Inactive |

### 5.5 Responsive behavior

| Breakpoint | Layout |
| --- | --- |
| `< 640px` | One column. Sidebar in a sheet. Tables become cards. Kanban scrolls horizontally. Bottom-safe form actions. |
| `640–1024px` | Two columns. Sidebar collapsed to icons at `md`, expanded at `lg`. |
| `> 1024px` | Full sidebar, 12-column dashboard grid, side tables with drawer detail. |

### 5.6 Accessibility

- Keyboard reachable menus, dialogs, drawers, and drag alternatives (move stage from a menu).
- Visible focus ring on glass (high-contrast outline).
- Labels on all inputs; errors linked with `aria-describedby`.
- Status never shown by color only (pill has text).
- Charts have a table or text summary alternative.
- Reduced motion and reduced transparency honored.

## 6. Error handling and states

| Situation | Behavior |
| --- | --- |
| Loading list or detail | Skeleton matching content shape |
| Empty list | `EmptyState` with one action (create or clear filter) |
| Query error | `ErrorState` with short message and Retry |
| Validation error (form) | Field messages from Zod, form stays open |
| Permission error from DB (`42501`) | Toast "You do not have access to this action" and refresh permission cache |
| Business rule error (RPC `P0001`) | Toast with the RPC message (written in plain words) |
| Unique conflict (`23505`) | Map to field message where known |
| Network or offline | Toast "Check your connection" with retry |
| Unexpected error | Error boundary page with Reload and Report (copies error id); details to console in dev only |
| 404 / 403 routes | Simple pages with link back |

## 7. Performance plan

- Route-level code splitting with lazy imports. Charts load only on pages that use them.
- One shared Realtime channel per layout, not per component.
- Lists paginate on the server (range + count) at 25/50/100.
- Dashboard and analytics use one RPC each, not many parallel table reads.
- Indexes from `DATABASE_SCHEMA.md` section 17; review slow queries with `pg_stat_statements` in Phase 13.
- Images sized, avatars small, no heavy hero assets. Inter loaded once with variable font.

## 8. Deployment

| Part | Platform | Notes |
| --- | --- | --- |
| Frontend | Vercel | Build `npm run build`, output `dist`. SPA rewrite to `index.html`. Env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. |
| Backend | Supabase hosted | Migrations applied with CLI. Functions deployed with CLI. Secrets set in dashboard. |
| Dev database | Supabase local (Docker) or a separate Supabase dev project | Never point local dev at production. |
| CI | GitHub Actions (Phase 2) | lint, typecheck, unit tests, build on pull request |

Branches: `main` (production), short-lived feature branches per phase. No direct pushes to production after launch.

## 9. Architecture risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| RLS policy gaps as tables grow | High | RLS tests in pgTAP per table; security checklist each phase; two-org and two-client test data. |
| Supabase type drift | Medium | Regenerate `database.ts` in every migration step; CI check that types are current. |
| Glass effect hurts readability or performance on low-end devices | Medium | Solid fallback, blur cap, `prefers-reduced-transparency`, blur only on few large surfaces. |
| Many modules in one SPA | Medium | Feature folders, lazy routes, shared composites, barrel imports. |
| Cron jobs double-post entries | High | Idempotent jobs with run markers; ledger is append-only with unique source keys per trigger. |
| Public proposal link leak | Medium | Token expiry, revoke on cancel, read-only RPC, no internal fields. |
| Multi-role staff | Low | Permission overrides now; multi-role is a future schema change. |
| Marketing scope is large | Medium | Phase 10 can be split into two rounds. |
| Email provider not chosen yet | Low | Isolate sending behind `send-email` function; swap provider in one place. |
| Node alpha on the dev machine | Medium | Pin Node LTS with `.nvmrc` in Phase 2. |
| Storage cost and file leaks | Medium | Private buckets, signed URLs, size limits, visibility per document. |
| Timezone and currency bugs | Medium | Store timestamptz, format in org timezone; single currency per doc in v1; tests with non-UTC org. |
| Free-plan Supabase pauses inactive projects | Low | Keep dev project active; production plan at launch. |

## Seed data
`supabase/seed.sql` contains reference data only and requires `app.allow_seed=on`. `supabase/seed_admin.sql` takes the admin email from the `admin_email` psql variable.

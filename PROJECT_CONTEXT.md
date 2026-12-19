# Project Context — Agency Operating System (Agency CRM)

> Phase 1 planning document. Status: **Draft — waiting for approval**.
> Last updated: 2026-12-19.

## 1. What we are building

A complete **Agency Operating System** for a digital growth agency.

It has two interfaces:

1. **Internal Agency Panel** — used by agency staff.
2. **Client Portal** — used by clients. A client sees only their own data.

### Internal roles

Administrator, Manager, Sales Executive, Developer, Designer, Marketing Executive, Accountant.

### Modules

| Group | Modules |
| --- | --- |
| Overview | Main Dashboard, Business Analytics |
| Sales | Sales Dashboard, Leads, Sales Pipeline, Follow-ups, Meetings, Proposals |
| Clients | All Clients, Active Clients, Inactive Clients, Client Feedback, Agreements |
| Operations | Projects, Milestones, Tasks, Calendar, Documents |
| Services | Catalog, Packages, Subscriptions |
| Marketing | SEO, Social Media, Advertising Campaigns, Content Calendar, Campaign Performance |
| Finance | Dashboard, Invoices, Transactions, Payments, Expenses, Reports |
| Team | Employees, Departments, Workload, Performance |
| System | Notifications, Activity Logs, Integrations, Settings, User Permissions |
| Client Portal | Dashboard, Projects, Project Progress, Deliverables, Documents, Invoices, Payments, Approvals, Support Requests |

## 2. Product rules (do not break)

- **Leads and clients are separate records.** They are linked, not merged.
- On lead conversion:
  - Keep the original lead and its full activity history.
  - Record the conversion date.
  - Block duplicate conversion of the same lead.
  - Create the client record and link it to the lead.
- **Client isolation.** A client user sees only rows that belong to their client record.
- **No public signup.** Accounts are created by invitation only.
- **Multi-organization ready, single agency now.** Every business table has `organization_id`.
- **Never trust the frontend for access control.** The database enforces access with Row Level Security (RLS).
- **Never expose the Supabase service-role key in the frontend.** Use it only in Edge Functions.

## 3. Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | React 18 + Vite + TypeScript |
| Styling | Tailwind CSS + shadcn/ui, glass theme ("Aurora Glass") |
| Icons | Lucide |
| Charts | Recharts |
| Motion | Framer Motion |
| Routing | React Router 7 (data router) |
| Server state | TanStack Query v5 (extra library — needs approval) |
| Forms | React Hook Form + Zod (extra libraries — needs approval) |
| Tables | TanStack Table via shadcn DataTable (extra library — needs approval) |
| Dates | date-fns |
| Toasts | sonner |
| Drag and drop | @dnd-kit (Phase 6 only) |
| Backend | Supabase: Postgres, Auth, Storage, Realtime, Edge Functions |
| DB types | Supabase CLI type generation |
| Tests | Vitest + React Testing Library + Playwright + pgTAP |
| Hosting | Vercel (frontend), Supabase (backend) |
| Source control | GitHub |

## 4. Documentation map

| File | Purpose |
| --- | --- |
| `PROJECT_CONTEXT.md` | This file. Goals, rules, decisions, phase log. |
| `ARCHITECTURE.md` | System design, routes, folders, modules, backend, UI strategy, risks. |
| `DATABASE_SCHEMA.md` | Tables, relations, RLS scope, conversion and finance rules, migrations. |
| `SECURITY.md` | Identity model, roles, permission matrix, storage, secrets, audit. |
| `DEVELOPMENT_ROADMAP.md` | 13 phases with scope, outputs and exit checks. |
| `TESTING.md` | Test strategy, tools, checklists, report format. |
| `TEST_REPORT.md` | Test results for each phase. |

## 5. Decisions log

| # | Decision | Reason |
| --- | --- | --- |
| D1 | Single agency now, multi-org schema from day 1. | Avoid a costly migration later. |
| D2 | Put all 10 planning deliverables inside the six required docs (plus `TEST_REPORT.md`). | One source of truth. |
| D3 | Uses `private` schema helper functions for RLS. | Prevent recursion in policies and keep one permission check. |
| D4 | Permission catalog table + role defaults + per-member overrides. | Flexible roles without code changes. |
| D5 | Lead conversion runs in one database function (`convert_lead_to_client`). | Atomic, no duplicates, no partial data. |
| D6 | Client-visible data lives in separate tables or views with no internal columns. | Simple, safe portal queries. |
| D7 | Stored invoice status is simple. `overdue` is derived from due date + balance. | No stale status jobs. |
| D8 | Append-only `transactions` ledger, filled by triggers. | One source for all money movement. |
| D9 | Per-org document numbers from `document_sequences`. | Gap-free numbering per org and doc type. |
| D10 | Soft delete / archive for core records. Void for invoices. No hard delete of business records. | Keep history and audit trail. |
| D11 | Do not install 21st.dev components by CLI. Rebuild the visual patterns with our stack. | CLI needs an API key and adds GSAP/d3-geo. All references are MIT. |
| D12 | UI direction: "Aurora Glass". Light and dark glass over an ambient gradient. Solid fallback. | Matches the chosen references and keeps text readable. |
| D13 | Client portal portal access is not created by lead conversion. It is a separate invite. | Client must not get login by accident. |
| D14 | Invite-only users for both internal panel and portal. | Agency controls access. |
| D15 | Startup defaults: currency USD, timezone UTC. Change in Settings at org setup. | Safe defaults before setup. |
| D16 | Manual payment recording first. No payment gateway. | Keep Phase 9 simple. |
| D17 | Proposal accepted in the portal or by a public token link. | Clients who do not use the portal can still accept. |
| D18 | Extra frontend libraries listed in section 3 need user approval. | User named the base stack only. |

## 6. Open items for approval

1. Approve the extra frontend libraries: TanStack Query, React Hook Form, Zod, TanStack Table, React Router 7, date-fns, sonner, @dnd-kit, @fontsource/inter.
2. Approve the default USD / UTC values.
3. Approve invite-only access for internal and client users.
4. Approve the email provider choice in Phase 3 (for invites and notifications).
5. Approve manual payments first (no gateway).
6. Approve proposal accept via portal and public token link.
7. Approve the "Aurora Glass" look with solid fallback.
8. Pin Node to an LTS version in Phase 2. Current machine has Node v27.0.0-alpha.

## 7. Phase log

| Phase | Name | Status | Notes |
| --- | --- | --- | --- |
| 1 | Planning and Architecture | **Done — waiting for approval** | 7 docs written. No code. |
| 2 | Frontend Foundation (UI, navigation, mock data) | **Done — approved** | 32 routes, Aurora Glass design system, reusable components, mock data behind `src/services`. Checks pass; see `PHASE_2_TEST_REPORT.md`. |
| 3 | Supabase backend foundation (Org, Team, Access Control) | **Done — verified** | 11 migrations, RLS on all public tables, storage policies, RPCs, Edge Function helpers. 21/21 DB tests pass. |
| 4 | Authentication and Permissions | **Done — verified, awaiting approval** | Supabase Auth, protected routes, permission nav, accounts page. Typecheck, lint, 21 unit tests, build, 11 e2e, 21 DB tests pass. See `PHASE_4_TEST_REPORT.md`. |
| 5 | Core CRM modules (real Supabase data) | Not started | |
| 5 | Clients and Lead Conversion | Not started | |
| 6 | Sales Pipeline, Proposals, Sales Dashboard | Not started | |
| 7 | Services, Packages, Subscriptions | Not started | |
| 8 | Operations | Not started | |
| 9 | Finance | Not started | |
| 10 | Marketing | Not started | |
| 11 | Client Portal | Not started | |
| 12 | Automation, Notifications, Integrations | Not started | |
| 13 | Dashboards, Analytics, Launch Hardening | Not started | |

## 8. Current workspace state

- The repo folder was empty at Phase 1 start. No git repo yet.
- Machine: Windows, Git Bash. Node v27.0.0-alpha, npm 12.2.3, bun 1.4.2. No pnpm.
- Phase 2 (frontend) is done and approved.
- Phase 3 (Supabase backend foundation) is done and verified: migrations, RLS, storage, RPCs. 21/21 DB tests pass.
- Phase 4 (authentication and permissions) is done and verified: Supabase Auth, protected routes, permission-based navigation, account management. Typecheck, lint, 21 unit tests, build, 11 e2e tests pass.
- Phase 4 awaits user approval before Phase 5.

## 9. Design references

All are MIT licensed. We reuse patterns only, not code or assets.

| Reference | What we take |
| --- | --- |
| Liquid Glass Dashboard v2 (21st.dev/@automateflows) | One large glass surface, tinted inner cards, frost strength control, light/dark. |
| Finance Dashboard Workspace (21st.dev/@wrapcoders) | KPI cards with sparklines, money flow view, expense breakdown. |
| Corbel Sales Dashboard (21st.dev/@codeandchill) | Revenue chart, goal gauge, activity heatmap, palette switch. |
| Glassy Dashboard Preview (ATLAS bundle) | Sidebar layout, date range switch, compare cards, status pills, recent activity table. |
| Client Management Hub (21st.dev/@wrapcoders) | Segmented filters, client cards, agreement progress, source breakdown. Used for leads and clients. |

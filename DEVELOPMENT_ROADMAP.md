# Development Roadmap

> Phase 1 planning document. Status: **Draft — waiting for approval**.
> Last updated: 2026-12-19.

## Rules for every phase

1. Finish only the current phase. Wait for user approval before the next one.
2. Test the phase deliverables. See `TESTING.md`.
3. Fix critical and high bugs before the phase ends.
4. Write the results in `TEST_REPORT.md`.
5. Update the docs when a decision or schema changes.
6. Keep migrations, types, and code in sync. One migration per change.
7. No phase is "done" until its exit check passes.

## Phase overview

| Phase | Name | Main result |
| --- | --- | --- |
| 1 | Planning and Architecture | 7 docs. No code. |
| 2 | Foundation, Auth, App Shell | Running app, login, route guards, glass shell, CI checks. |
| 3 | Org, Team, Access Control | Team, roles, permissions, settings, notifications, activity logs. |
| 4 | Leads, Follow-ups, Meetings | Full lead lifecycle before conversion. |
| 5 | Clients and Lead Conversion | Clients, contacts, agreements, feedback, atomic conversion. |
| 6 | Sales Pipeline, Proposals, Sales Dashboard | Deals, kanban, proposals, sales numbers. |
| 7 | Services, Packages, Subscriptions | What we sell and recurring plans. |
| 8 | Operations | Projects, milestones, tasks, calendar, documents, deliverables. |
| 9 | Finance | Invoices, payments, expenses, ledger, reports. |
| 10 | Marketing | SEO, social, ads, content, campaign performance. |
| 11 | Client Portal | Client-facing app with approvals and support. |
| 12 | Automation, Notifications, Integrations | Workflows, email, reminders, integration sync. |
| 13 | Dashboards, Analytics, Launch Hardening | Main dashboard, analytics, workload, performance, launch checks. |

---

## Phase 1 — Planning and Architecture (done, waiting for approval)

**Scope**
- Inspect the empty repo and the machine.
- Study the five design references.
- Write the 10 planning deliverables inside the 7 docs.

**Outputs**
- `PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `SECURITY.md`, `DEVELOPMENT_ROADMAP.md`, `TESTING.md`, `TEST_REPORT.md`.

**Exit check**
- All 7 docs exist and cover the 10 deliverables.
- User approves the plan and open items.

---

## Phase 2 — Foundation, Auth, App Shell (done, approved)

**Scope**
- Pin Node LTS (for example Node 22 LTS) and npm. Add `.nvmrc` and `.gitignore`.
- Init git and GitHub repo (only when the user agrees). First commit.
- Scaffold Vite + React + TypeScript. Add Tailwind, shadcn/ui, Lucide, Recharts, Framer Motion, React Router 7, TanStack Query, React Hook Form, Zod, date-fns, sonner, @fontsource/inter.
- Create Supabase project. Add local Supabase (CLI) for dev. Write first migrations: `organizations`, `profiles`, `organization_members`, `permissions`, `role_permissions`, `member_permissions`, `private` helper functions, base RLS.
- Auth: email + password login, invite-only, password reset. No public signup.
- Route guards: `RequireAuth`, `RequirePermission`, `RequireRole`, portal guard.
- App shell: sidebar by module groups, top bar, user menu, theme switch (light/dark), command palette (optional), error boundary, 404 page.
- Shared UI kit: `PageHeader`, `QueryState` (loading/empty/error), `EmptyState`, `ErrorState`, `DataTable`, `StatCard`, `FormField`, `ConfirmDialog`.
- Central API client (Supabase), query client, error handler, toast helper.
- Design tokens for "Aurora Glass".
- Checks: `npm run lint`, `npm run typecheck`, `npm run build`, one smoke test.

**Exit check**
- App builds and starts. Login works with an invited user. Guarded routes block wrong roles. No console errors. Test report updated.

---

## Phase 3 — Organization, Team, Access Control (done, verified)

**Scope**
- Tables: `departments`, `organization_members` extras, `member_permissions`, `notifications`, `activity_logs`, `integrations` (empty shell), audit triggers.
- Org settings: name, logo, currency, timezone, date format, invoice prefix, proposal prefix.
- Team: employee list, invite user (Edge Function `invite-user`), edit member, set department, set role, per-member permission overrides, deactivate member.
- User Permissions page: role matrix view and edit (admin only).
- Notifications: in-app list, unread badge, mark read.
- Activity Logs: filter by user, module, action, date.
- Settings pages: Organization, Profile, Security (change password).

**Exit check**
- Admin can invite a user and assign a role. A member without permission cannot open the page or read the rows. Activity log records changes. Test report updated.

---

## Phase 4 — Authentication and Permissions (done, verified, awaiting approval)

> Note: this phase covers Supabase Auth, protected routes, permission-based navigation, and account management. The original Leads/Follow-ups/Meetings scope moves to a later phase.

**Scope**
- Tables: `leads`, `lead_activities`, `follow_ups`, `meetings`, `meeting_attendees`.
- Leads: list, filters (status, source, owner, rating), create, edit, detail page with timeline, assign owner, status changes, archive.
- Lead activity log: calls, emails, notes, status changes.
- Follow-ups: list (today, overdue, upcoming), create from lead, mark done, reschedule.
- Meetings: list and calendar view, create, link to lead, attendees, outcome notes.
- RLS for all three roles (admin, manager, sales) and read rules for others.

**Exit check**
- Create, edit, and archive a lead. Timeline records each change. Follow-up and meeting link to the lead. Test report updated.

---

## Phase 5 — Clients and Lead Conversion

**Scope**
- Tables: `clients`, `client_contacts`, `client_feedback`, `client_agreements`, `message_threads`, `messages`, `documents` (schema and storage policies).
- Lead conversion RPC `convert_lead_to_client`. UI: "Convert to client" dialog with checks.
- Clients: All, Active, Inactive lists; detail page with tabs (overview, contacts, projects, agreements, documents, feedback, messages, finance links).
- Contacts: primary contact, add/edit.
- Agreements: upload, link, dates, status.
- Feedback: record and view.
- Internal messages on client (threads).
- Show source lead and conversion date. Link back to the original lead.
- Block second conversion in UI and in DB.

**Exit check**
- Convert a lead. Lead stays, status is `converted`, conversion date is set. Client is linked. Second conversion fails with a clear error. Test report updated.

---

## Phase 6 — Sales Pipeline, Proposals, Sales Dashboard

**Scope**
- Tables: `pipeline_stages`, `deals`, `deal_stage_history`, `proposals`, `proposal_items`, `revenue_targets`.
- Pipeline: kanban board with @dnd-kit, drag deal between stages (permission checked), stage totals, filters by owner and date.
- Deals: create, edit, link to lead or client, value, close date, won/lost.
- Proposals: build from items, status flow (`draft` → `sent` → `accepted` / `rejected` / `cancelled`), derived `viewed` and `expired`, document number, public accept link token.
- Sales Dashboard: revenue, pipeline value, win rate, stage funnel, leaderboard, target gauge.

**Exit check**
- Move a deal across stages. Stage history is recorded. Create and send a proposal. Public link shows the proposal. Test report updated.

---

## Phase 7 — Services, Packages, Subscriptions

**Scope**
- Tables: `services`, `packages`, `package_services`, `subscriptions`, `subscription_items`.
- Service catalog: categories, price, billing type (one-time, monthly, quarterly, yearly), active flag.
- Packages: bundle services with package price.
- Subscriptions: link to client, package or items, start/end, billing cycle, status (`active`, `paused`, `cancelled`), next billing date.
- Client detail gets a Subscriptions tab.

**Exit check**
- Create service, package, and subscription. Subscription shows on the client. Test report updated.

---

## Phase 8 — Operations

**Scope**
- Tables: `projects`, `project_members`, `milestones`, `tasks`, `task_comments`, `calendar_events`, `deliverables`, `approvals`, `documents` (full).
- Projects: list, create from client, status, dates, members, progress.
- Milestones: per project, due dates, status.
- Tasks: list and board by status, assignee, priority, due date, comments, links to milestone.
- Calendar: month and week view, events from meetings, tasks, milestones, content, project dates.
- Documents: upload to private storage, folders by client/project, download via signed URLs, visibility (`internal`, `client`).
- Deliverables: create, link to project, version, mark delivered.
- Approvals: internal approval record (client side in Phase 11).

**Exit check**
- Create a project, milestone, and task. Upload and open a document. Non-member restrictions work. Test report updated.

---

## Phase 9 — Finance

**Scope**
- Tables: `expense_categories`, `invoices`, `invoice_items`, `payments`, `expenses`, `transactions`, `document_sequences` triggers.
- Finance dashboard: income, expenses, outstanding, overdue, cash flow chart.
- Invoices: create, items, tax, discount, send (status), record payment, void, PDF print view.
- Payments: list, record full or partial payment (triggers ledger and invoice balance/status).
- Expenses: create (link client or project), approve or reject.
- Transactions: read-only ledger with filters.
- Reports: revenue by client/service/period, expenses by category, profit and loss, outstanding aging.

**Exit check**
- Create an invoice, record a partial payment, then the rest. Status goes `sent → partial → paid`. Ledger rows match. Void works. Test report updated.

---

## Phase 10 — Marketing

**Scope**
- Tables: `campaigns`, `ad_campaign_details`, `campaign_metrics`, `seo_projects`, `seo_keywords`, `seo_rankings`, `social_accounts`, `social_posts`, `social_post_metrics`, `content_items`.
- SEO: projects per client, keywords, rank history chart.
- Social Media: accounts, posts, post metrics.
- Advertising Campaigns: campaign, budget, channel, metrics, campaign metrics over time.
- Content Calendar: month view of content items by status and channel.
- Campaign Performance: charts for spend, leads, CPL, ROAS, engagement.

**Exit check**
- Create a campaign with metrics. Charts show data. Content calendar shows items. Test report updated.

---

## Phase 11 — Client Portal

**Scope**
- Tables/views: `client_users`, portal-safe views (`portal_projects`, `portal_invoices`, `portal_documents`, `portal_deliverables`, `portal_approvals`, `portal_payments`), `support_requests`, `support_request_replies`, portal messages.
- Portal auth: invite client user, link to client record, first login.
- Portal shell: simple sidebar, client name, logout.
- Pages: Dashboard, Projects, Project Progress, Deliverables, Documents (client-visible only), Invoices, Payments, Approvals (accept/reject), Support Requests, Feedback.
- RLS for `client_user` on all portal views and actions.
- Public proposal accept page stays.

**Exit check**
- Client user of Client A sees no data of Client B. Client can approve a deliverable and open a support request. Internal user cannot use portal as client. Test report updated.

---

## Phase 12 — Automation, Notifications, Integrations

**Scope**
- Tables: `workflows`, `workflow_runs` (future-facing, minimal now).
- Edge Functions: `send-email` (provider chosen in this phase or Phase 3), `notify`, scheduled cron for follow-up reminders, invoice due and overdue notices, recurring subscriptions and invoices, `integration-sync`.
- Notification rules: on assign, on due date, on status change, on payment, on approval, on support request.
- Integrations page: connect forms (Google Calendar, email, ad platforms, social). Secrets stay in Edge Function env.
- Email templates: invite, password reset, proposal, invoice, reminder, approval request, support reply.

**Exit check**
- A trigger creates a notification. A scheduled job sends reminders in local dev. Integration credentials never reach the browser. Test report updated.

---

## Phase 13 — Dashboards, Analytics, Launch Hardening

**Scope**
- Main Dashboard: role-aware widgets (my tasks, today follow-ups, pipeline, revenue, open projects, recent activity).
- Business Analytics: revenue trends, client growth, retention, service mix, marketing ROI, team utilization.
- Team Workload and Employee Performance pages (derived from tasks, projects, deals).
- Cross-module search (optional).
- Performance pass: code split routes, lazy load charts, image sizing.
- Security pass: review every RLS policy and storage policy, test cross-org and cross-client access, check secrets.
- Accessibility pass: keyboard, focus, contrast on glass, reduced motion.
- Final test run, bug fixes, full `TEST_REPORT.md`, README, deploy to Vercel, set env vars, connect GitHub.

**Exit check**
- Production URL works. All critical tests pass. All known issues listed. Test report complete.

---

## Milestone summary

| Milestone | Phases | Usable result |
| --- | --- | --- |
| M1 | 1–3 | Staff can log in, manage team and roles. |
| M2 | 4–6 | Full sales flow from lead to accepted proposal. |
| M3 | 7–9 | Services, delivery, and money flow. |
| M4 | 10–11 | Marketing and client portal. |
| M5 | 12–13 | Automation and launch. |

## Risk to schedule

- Marketing (Phase 10) has many small tables and may be split into two rounds (SEO/Social, then Ads/Content) if it grows.
- Integrations need third-party API keys. If keys are late, build the pages and leave sync off.
- Email provider setup needs a domain. Local dev can use a test mailbox.

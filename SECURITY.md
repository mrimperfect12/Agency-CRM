# Security and Access Control

> Phase 1 planning document. Status: **Draft — waiting for approval**.
> Last updated: 2026-12-19.

## 1. Security goals

1. A user sees only data of their own organization.
2. A client portal user sees only data of their own client record.
3. Access is enforced in the database (RLS), not only in the frontend.
4. Staff do only what their role and permission allow.
5. Secrets never reach the browser.
6. Important actions leave an audit trail.

## 2. Identity model

| Account type | How it is created | Linked through | Lands in |
| --- | --- | --- | --- |
| Internal user | Invite from Team page (admin or manager) | `organization_members` | `/app` |
| Client user | Invite from Client detail page | `client_users` | `/portal` |

Rules:
- No public signup. Supabase Auth signup is disabled for direct calls; users are created by the `invite-user` Edge Function with the service-role key.
- A profile row is created by trigger when an auth user is created.
- One auth user maps to one role type: internal or client user. If both links exist, the app shows a choice and the database still applies the stricter rule (client data only through portal policies).
- A member with status `suspended` or `deactivated` passes no permission checks.
- A client user with status `suspended` gets no portal rows.

## 3. Roles

Internal roles (enum `member_role`): `admin`, `manager`, `sales`, `developer`, `designer`, `marketing`, `accountant`.
Portal role: `client_user` (not in `member_role`; defined by `client_users` rows).

- Role gives a default permission set from `role_permissions`.
- `member_permissions` can `grant` or `deny` a single permission for one member. `deny` wins over both role default and `grant`.
- `admin` always passes `has_org_permission`. Admin does not need override rows.

### Permission check flow

```
auth.uid()
  → organization_members (user_id = auth.uid(), organization_id = row.organization_id, status = 'active')
  → role = 'admin' ? true
  → member_permissions (deny → false, grant → true)
  → role_permissions (role, permission_key) exists
```

The helper is `private.has_org_permission(org_id, key)`. It is `security definer` with `set search_path = ''` and stable. Policies call it with `(select private.has_org_permission(organization_id, 'key'))` so it runs once per query.

## 4. Permission matrix

Roles: **A** = Admin, **M** = Manager, **S** = Sales, **D** = Developer, **G** = Designer, **MK** = Marketing, **AC** = Accountant.
✓ = allowed by default. — = not allowed.

### Overview

| Permission key | A | M | S | D | G | MK | AC |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `dashboard.view` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `analytics.view` | ✓ | ✓ | — | — | — | — | ✓ |

### Sales

| Permission key | A | M | S | D | G | MK | AC |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `leads.view` | ✓ | ✓ | ✓ | — | — | — | — |
| `leads.create` | ✓ | ✓ | ✓ | — | — | — | — |
| `leads.edit` | ✓ | ✓ | ✓ | — | — | — | — |
| `leads.delete` | ✓ | ✓ | — | — | — | — | — |
| `leads.convert` | ✓ | ✓ | ✓ | — | — | — | — |
| `followups.view` | ✓ | ✓ | ✓ | — | — | — | — |
| `followups.manage` | ✓ | ✓ | ✓ | — | — | — | — |
| `meetings.view` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| `meetings.manage` | ✓ | ✓ | ✓ | — | — | — | — |
| `pipeline.view` | ✓ | ✓ | ✓ | — | — | — | — |
| `pipeline.manage` | ✓ | ✓ | ✓ | — | — | — | — |
| `pipeline.stages.manage` | ✓ | ✓ | — | — | — | — | — |
| `proposals.view` | ✓ | ✓ | ✓ | — | — | — | ✓ |
| `proposals.manage` | ✓ | ✓ | ✓ | — | — | — | — |

### Clients

| Permission key | A | M | S | D | G | MK | AC |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `clients.view` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `clients.create` | ✓ | ✓ | ✓ | — | — | — | — |
| `clients.edit` | ✓ | ✓ | ✓ | — | — | — | — |
| `clients.delete` | ✓ | ✓ | — | — | — | — | — |
| `feedback.view` | ✓ | ✓ | ✓ | — | — | ✓ | — |
| `feedback.manage` | ✓ | ✓ | — | — | — | — | — |
| `agreements.view` | ✓ | ✓ | ✓ | — | — | — | ✓ |
| `agreements.manage` | ✓ | ✓ | ✓ | — | — | — | — |
| `messages.view` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| `messages.manage` | ✓ | ✓ | ✓ | — | — | — | — |

### Operations

| Permission key | A | M | S | D | G | MK | AC |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `projects.view` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| `projects.manage` | ✓ | ✓ | — | — | — | — | — |
| `projects.delete` | ✓ | ✓ | — | — | — | — | — |
| `tasks.view` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| `tasks.manage` | ✓ | ✓ | — | ✓ | ✓ | ✓ | — |
| `calendar.view` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `calendar.manage` | ✓ | ✓ | ✓ | — | — | ✓ | — |
| `documents.view` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `documents.manage` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `documents.delete` | ✓ | ✓ | — | — | — | — | — |
| `deliverables.manage` | ✓ | ✓ | — | ✓ | ✓ | ✓ | — |
| `approvals.manage` | ✓ | ✓ | — | ✓ | ✓ | ✓ | — |

Note: `tasks.manage` lets a developer, designer, or marketing user edit tasks where they are a project member, or where they are the assignee. See `DATABASE_SCHEMA.md` section 7.

### Services

| Permission key | A | M | S | D | G | MK | AC |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `services.view` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `services.manage` | ✓ | ✓ | — | — | — | — | — |
| `subscriptions.view` | ✓ | ✓ | ✓ | — | — | — | ✓ |
| `subscriptions.manage` | ✓ | ✓ | ✓ | — | — | — | — |

### Marketing

| Permission key | A | M | S | D | G | MK | AC |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `seo.view` | ✓ | ✓ | — | — | — | ✓ | — |
| `seo.manage` | ✓ | ✓ | — | — | — | ✓ | — |
| `social.view` | ✓ | ✓ | — | — | ✓ | ✓ | — |
| `social.manage` | ✓ | ✓ | — | — | ✓ | ✓ | — |
| `ads.view` | ✓ | ✓ | — | — | — | ✓ | ✓ |
| `ads.manage` | ✓ | ✓ | — | — | — | ✓ | — |
| `content.view` | ✓ | ✓ | — | — | ✓ | ✓ | — |
| `content.manage` | ✓ | ✓ | — | — | ✓ | ✓ | — |
| `performance.view` | ✓ | ✓ | — | — | — | ✓ | ✓ |

### Finance

| Permission key | A | M | S | D | G | MK | AC |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `finance.view` | ✓ | ✓ | — | — | — | — | ✓ |
| `invoices.view` | ✓ | ✓ | — | — | — | — | ✓ |
| `invoices.manage` | ✓ | — | — | — | — | — | ✓ |
| `payments.view` | ✓ | ✓ | — | — | — | — | ✓ |
| `payments.manage` | ✓ | — | — | — | — | — | ✓ |
| `expenses.view` | ✓ | ✓ | — | — | — | — | ✓ |
| `expenses.create` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `expenses.approve` | ✓ | ✓ | — | — | — | — | ✓ |
| `transactions.view` | ✓ | — | — | — | — | — | ✓ |
| `finance.reports.view` | ✓ | ✓ | — | — | — | — | ✓ |
| `finance.settings.manage` | ✓ | — | — | — | — | — | ✓ |

Note: every internal member can create an expense for themselves (`OWN` rows). `expenses.view` sees all rows; members always see their own rows.

### Team, targets, and system

| Permission key | A | M | S | D | G | MK | AC |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `team.view` | ✓ | ✓ | — | — | — | — | — |
| `team.workload.view` | ✓ | ✓ | — | — | — | — | — |
| `team.performance.view` | ✓ | ✓ | — | — | — | — | — |
| `team.manage` | ✓ | ✓ | — | — | — | — | — |
| `team.roles.manage` | ✓ | — | — | — | — | — | — |
| `system.activity.view` | ✓ | ✓ | — | — | — | — | — |
| `system.settings.manage` | ✓ | — | — | — | — | — | — |
| `system.permissions.manage` | ✓ | — | — | — | — | — | — |
| `system.integrations.manage` | ✓ | — | — | — | — | — | — |
| `targets.manage` | ✓ | ✓ | — | — | — | — | — |

Notifications are per user. Each signed-in user reads and updates only their own rows. No key needed.

## 5. Permission keys — page and action map

| Module | Page | View key | Write key |
| --- | --- | --- | --- |
| Overview | Main Dashboard | `dashboard.view` | — |
| Overview | Business Analytics | `analytics.view` | `targets.manage` |
| Sales | Sales Dashboard | `pipeline.view` | — |
| Sales | Leads | `leads.view` | `leads.create`, `leads.edit`, `leads.delete`, `leads.convert` |
| Sales | Pipeline | `pipeline.view` | `pipeline.manage`, `pipeline.stages.manage` |
| Sales | Follow-ups | `followups.view` | `followups.manage` |
| Sales | Meetings | `meetings.view` | `meetings.manage` |
| Sales | Proposals | `proposals.view` | `proposals.manage` |
| Clients | All / Active / Inactive | `clients.view` | `clients.create`, `clients.edit`, `clients.delete` |
| Clients | Feedback | `feedback.view` | `feedback.manage` |
| Clients | Agreements | `agreements.view` | `agreements.manage` |
| Clients | Messages (client) | `messages.view` | `messages.manage` |
| Operations | Projects, Milestones | `projects.view` | `projects.manage`, `projects.delete` |
| Operations | Tasks | `tasks.view` | `tasks.manage` |
| Operations | Calendar | `calendar.view` | `calendar.manage` |
| Operations | Documents, Deliverables | `documents.view`, `tasks.view` | `documents.manage`, `deliverables.manage` |
| Services | Catalog, Packages | `services.view` | `services.manage` |
| Services | Subscriptions | `subscriptions.view` | `subscriptions.manage` |
| Marketing | SEO | `seo.view` | `seo.manage` |
| Marketing | Social Media | `social.view` | `social.manage` |
| Marketing | Advertising | `ads.view` | `ads.manage` |
| Marketing | Content Calendar | `content.view` | `content.manage` |
| Marketing | Campaign Performance | `performance.view` | — |
| Finance | Dashboard, Invoices, Payments, Expenses, Reports | `finance.view` / per sub-key | `invoices.manage`, `payments.manage`, `expenses.create`, `expenses.approve` |
| Finance | Transactions | `transactions.view` | — |
| Team | Employees, Departments, Workload, Performance | `team.view` | `team.manage`, `team.roles.manage` |
| System | Activity Logs | `system.activity.view` | — |
| System | Settings | `system.settings.manage` | `system.settings.manage` |
| System | User Permissions | `system.permissions.manage` | `system.permissions.manage` |
| System | Integrations | `system.integrations.manage` | `system.integrations.manage` |

## 6. Row Level Security rules

Every table: `alter table ... enable row level security;` and `force row level security;` (except tables only touched by definer functions). Default is deny.

### Standard patterns

- **Org read:** `using (organization_id in (select private.my_org_ids()))` combined with a permission key.
- **Org write:** `using (private.has_org_permission(organization_id, 'x.manage')) with check (private.has_org_permission(organization_id, 'x.manage'))`.
- **Own rows:** `using (user_id = auth.uid())`.
- **Client portal read:** `using (client_id in (select private.current_client_ids()) and <visibility rule>)`.
- **Cross-tenant guard:** `with check` always requires membership in the row's `organization_id`. Client-supplied `organization_id` must match the member's org. Composite FKs stop linking rows across orgs.
- **Append-only tables** (`activity_logs`, `lead_activities`, `deal_stage_history`, `transactions`): select policy only. No update or delete policy. Writes go through triggers or definer functions.
- **Delete:** no delete policy for core business tables. Archive by setting `archived_at`. Delete only for join rows (`project_members`, `package_services`, `meeting_attendees`, `proposal_items` of draft proposals, `invoice_items` of draft invoices).

### Specific rules

| Table / area | Rule |
| --- | --- |
| `leads` | Sales edits only leads they can see; all internal sales roles see all org leads in v1. Conversion fields (`converted_*`) are not writable by clients; a trigger rejects direct writes to them outside the RPC. |
| `clients` | `internal_notes` never enters portal views. Portal users have no policy on `clients`. |
| `client_users` | A client user reads only their own link row. Internal write needs `clients.edit`. |
| `notifications` | Read/update own. Insert by trigger or definer function only. |
| `documents` | Visibility `internal` rows are blocked for portal users in both table RLS and storage policy. Storage path must start with `{organization_id}/` matching the row. |
| `messages` | Portal sees threads with `visibility = 'client'` for own client only. Internal notes are a separate thread visibility. |
| `approvals`, `deliverables` | Portal update only through RPC with ownership check. Direct table update not permitted for portal users. |
| `proposals` public token | No table policy for `anon`. RPC `get_public_proposal(token)` returns only safe fields for a `sent` proposal with a live token. |
| `profiles` | Own row read/update. Co-member names and avatars through a view that limits columns. |
| `organizations` | Select for own org. Update `system.settings.manage`. |
| `permissions` | Read for signed-in users. Write: no policy (seeded by migration). |
| `role_permissions` | Read for signed-in users. Write: no policy (seeded by migration). |
| `member_permissions` | Write only with `team.roles.manage` (admin). A user cannot grant themselves a permission. |
| `support_requests`, `replies` | Portal: own client only. `is_internal_note` replies hidden from portal users. |
| `expenses` | Member sees own rows. `expenses.view` sees all. Edit own rows only while `status = 'pending'`. Approver cannot change the amount without an audit row. |

## 7. Client portal isolation

1. Every portal query uses portal views filtered by `client_id in (select private.current_client_ids())`.
2. Portal users have no permission on internal module tables except the portal-safe select policies listed above.
3. A single client can have more than one portal user (for example, two contacts). Each maps to the same `client_id`.
4. Portal RPCs validate ownership again inside the function, even when called from a checked UI.
5. Portal views exclude internal columns (`budget`, `internal_notes`, `created_by`, internal comments).
6. Test case per phase: create Client A and Client B, one portal user each, and check that A cannot read or change any row of B by id (direct query and RPC).

## 8. Storage security

- `documents` and `receipts` buckets are private. No public URLs.
- Signed URLs expire (default 60 minutes). The UI requests a fresh URL per open.
- Storage policies mirror table policies: org membership + `documents.view` for internal files; portal client id + `/client/` path segment for client files; `documents.manage` for upload/delete.
- Uploads check size limit (25 MB) and MIME type allow list (pdf, images, docx, xlsx, pptx, zip, csv, txt, mp4). Reject others.
- File names are sanitized. The storage path never contains user-controlled folder escapes (`..`).
- `receipts` uploads are limited to the uploader's own folder; approvers get read with `expenses.view`.

## 9. Secrets and keys

| Secret | Where it lives | Browser? |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Vercel env, `.env.local` | yes (public) |
| `VITE_SUPABASE_ANON_KEY` | Vercel env, `.env.local` | yes (public, RLS applies) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Edge Function secrets only | **never** |
| Email provider key | Edge Function secrets | no |
| Integration provider secrets | Edge Function secrets | no |

Rules:
- `.env*` files are git-ignored, except `.env.example` with names only.
- The frontend never imports a service-role client. One client file creates the anon client.
- Edge Functions verify the caller's JWT and re-check permissions before using the admin client.
- Vercel preview and production use separate env values. Keys are rotated if exposed.
- CI checks for forbidden strings (`service_role`, `SERVICE_ROLE`) in `src/`.

## 10. Authentication rules

- Invite-only. Supabase Auth email signup is off.
- Password policy: minimum 10 characters. Reset by email link.
- Session stored by Supabase client (local storage). Refresh token rotation on.
- Redirect URLs are an allow list (production domain, localhost dev).
- On login, the app checks for an active `organization_members` row (internal) or `client_users` row (portal). Neither = access denied page with sign-out.
- Suspended or deactivated member: session is rejected on the next request by RLS (all permission checks fail). The UI shows "Access removed".
- Optional (Phase 13): TOTP MFA for admin role.

## 11. Public links

- Only proposals have a public link (`/p/:token`).
- Token: random UUID v4 stored in `proposals.public_token`, created at send time, revoked on cancel or replace.
- The public RPC returns: org name and logo, proposal number, title, items, totals, notes, terms, valid until, status. No internal ids beyond the proposal id, no staff emails, no client internal notes.
- Expired, cancelled, rejected, or already accepted proposals show a read-only state. Accept/Reject only when `status = 'sent'` and not expired.
- Rate limit: public RPCs are cheap; the Edge layer also applies basic IP rate limiting in Phase 12.
- Viewing sets `first_viewed_at` once.

## 12. Input validation

- Frontend: React Hook Form + Zod schemas in `src/features/<module>/schemas.ts`. Shared field rules (email, phone, money, date).
- Database: constraints (not null, check, unique, enum, FK). Critical rules also in RPCs (for example conversion, approvals).
- Never build SQL from strings. Use PostgRPC filters and RPC parameters only.
- User text rendered as text (React escapes). No `dangerouslySetInnerHTML` for user data. Rich text, if added, must be sanitized.
- File uploads validated for type and size on client and in storage policy.
- Number and date inputs parsed with explicit formats; no `eval`.

## 13. Audit logging

- `activity_logs` records: actor, role, module, action, entity type and id, a short summary, and changed fields (old → new) for important tables.
- Logged events: login, invite, role or permission change, member deactivate, org settings change, lead create/update/convert, client create/update/archive, deal stage move, proposal send/accept/reject, project/task changes, document upload/delete, invoice issue/void, payment record/void, expense approve/reject, subscription change, integration connect/disconnect, approval decision.
- Logs are append-only. Admin and manager read them. No UI delete.
- Retention: keep all logs in v1. Revisit if storage grows.

## 14. Frontend protection (not a security boundary)

- `RequireAuth` checks the session.
- `RequirePermission` hides routes and buttons. It helps usability only.
- `RequirePortal` keeps internal users out of `/portal` and portal users out of `/app`.
- Every write still passes RLS and RPC checks. A user who calls the API directly gets a database error, not data.
- Route guards show friendly 403 and 404 pages; errors are logged to the console in dev only.

## 15. Security checklist per phase

- [ ] RLS enabled and tested on every new table (allow and deny cases, two orgs, two clients).
- [ ] No service-role key in frontend code or env with `VITE_` prefix.
- [ ] Cross-org id injection test passes (sending another org's id returns zero rows or an error).
- [ ] Portal user cannot read internal-only columns or rows (checked with SQL as the portal user).
- [ ] Storage policies match table visibility.
- [ ] New permission keys added to `permissions` seed and to this document.
- [ ] Input validation added in Zod and in DB constraints.
- [ ] Audit rows written for new important actions.
- [ ] Error messages do not leak internal details (no raw SQL errors, no stack traces in production UI).

## 16. Known risks and limits (v1)

| Risk | Level | Note / plan |
| --- | --- | --- |
| Glass UI can reduce text contrast | Medium | Solid fallback colors, contrast check in Phase 13, `prefers-reduced-transparency` support. |
| Single-role per member | Low | A sales user who also does delivery gets permission overrides. Multi-role is a future change. |
| Sales roles see all org leads and clients | Low | Accepted for a small agency. Row ownership rules can be added later. |
| No email verification on invited users | Low | Supabase invite link is single-use and expires. |
| Public proposal token can be forwarded | Low | Token expiry and manual cancel; read-only data only. |
| Service-role key in Edge Function | Medium | Keep secrets in Supabase only; functions verify caller JWT and permission before admin writes. |
| No automated backup test | Low | Use Supabase daily backups on paid plan. Document restore steps at launch. |
| Rate limiting of public RPC | Low | Add in Phase 12; proposal RPC is read-mostly and token-gated. |
| MFA not enabled | Medium | Optional TOTP for admin in Phase 13; strong password policy now. |
| Audit log not tamper-proof at DB owner level | Low | Append-only policy for app users; DB owner can still edit. Accepted. |

## Password policy
- Supabase Auth enforces minimum 10 characters with upper, lower, and digit classes.
- The app validates new passwords with the shared zod schema in src/lib/validation.ts.

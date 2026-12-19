# Database Schema

> Phase 1 planning document. Status: **Draft — waiting for approval**.
> Last updated: 2026-12-19. Target: Supabase Postgres 15+.

## 1. Conventions

| Rule | Value |
| --- | --- |
| Names | `snake_case`, tables in plural |
| Primary key | `id uuid primary key default gen_random_uuid()` |
| Tenant key | `organization_id uuid not null references organizations(id)` on every business table |
| Timestamps | `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()` (trigger) |
| Author | `created_by` / `uploaded_by_member` → `organization_members(id)` |
| Soft delete | `archived_at timestamptz` (null = active). Core business tables only. |
| Money | `numeric(14,2)`. Never float. Currency `char(3)` default from org. |
| Percent / rate | `numeric(6,3)` |
| Enums | Postgres enum types, one migration per change |
| Extra data | `jsonb` only for loose data (`metadata`, `config`), never for core fields |
| Numbers | Per-org, per-type, per-year: `document_sequences` |
| Cross-org links | Composite FK `(organization_id, id)` where tables link inside one org |
| RLS | Enabled on every table. Default deny. No policy = no access. |
| Helper functions | `private` schema, `security definer`, `set search_path = ''` |
| Types | Generated with Supabase CLI into `src/types/database.ts` |

### Identity model

- `auth.users` holds the login. `profiles` holds the person data (1:1 with `auth.users`).
- `organization_members` links a profile to an org with one internal role.
- `client_users` links a profile to one client record for portal access.
- A user can be an internal member of one org. Portal users are separate accounts.

### RLS scope codes (used in the table lists)

| Code | Who can read or write |
| --- | --- |
| `ORG` | Active members of the org |
| `ORG:perm` | Members with permission `perm` (`has_org_permission(org_id, perm)`) |
| `ORG:perm(w)` | Read with `perm.view`, write with listed key |
| `OWN` | The member's own rows only (for example own notifications, own expense drafts) |
| `CLIENT` | Internal users with the key, or portal users of that client (`current_client_ids()`) |
| `CLIENT:internal` | Internal users only (no portal access) |
| `TOKEN` | No direct table select. Access only through a `security definer` RPC with a valid token |
| `CATALOG` | Read-only catalog for all signed-in users |

Admin always passes `has_org_permission` through the `admin` role check in the helper.

### RLS helper functions (`private` schema)

| Function | Returns | Use |
| --- | --- | --- |
| `is_org_member(org uuid)` | bool | Active member of org |
| `current_member(org uuid)` | `organization_members` row | Member id, role, department |
| `has_org_permission(org uuid, perm text)` | bool | Role default or member override. Admin returns true. |
| `is_admin(org uuid)` | bool | Role is `admin` |
| `current_client_ids()` | setof uuid | Client ids linked to `auth.uid()` through active `client_users` |
| `current_client_user(client uuid)` | bool | Portal user of this client |
| `next_document_number(org uuid, doc_type text)` | text | Atomic number, called by triggers |
| `log_activity(...)` | void | Insert into `activity_logs` |

## 2. Domain ERDs

### 2.1 Core and access

```mermaid
erDiagram
  organizations ||--o{ organization_members : has
  organizations ||--o{ departments : has
  organizations ||--o{ document_sequences : has
  profiles ||--o{ organization_members : joins
  profiles ||--o{ notifications : gets
  departments ||--o{ organization_members : groups
  organization_members ||--o{ member_permissions : overrides
  permissions ||--o{ role_permissions : defaults
  permissions ||--o{ member_permissions : overrides
  organizations ||--o{ activity_logs : records
  organizations ||--o{ integrations : connects
```

### 2.2 Sales (before conversion)

```mermaid
erDiagram
  organizations ||--o{ leads : owns
  leads ||--o{ lead_activities : logs
  leads ||--o{ follow_ups : schedules
  leads ||--o{ meetings : schedules
  leads ||--o{ deals : opens
  leads |o--o| clients : "converted to (unique)"
  pipeline_stages ||--o{ deals : holds
  deals ||--o{ deal_stage_history : tracks
  deals ||--o{ proposals : quotes
  proposals ||--o{ proposal_items : contains
```

### 2.3 Clients

```mermaid
erDiagram
  organizations ||--o{ clients : owns
  clients ||--o{ client_contacts : has
  clients ||--o{ client_users : portal
  clients ||--o{ client_feedback : receives
  clients ||--o{ client_agreements : signs
  clients ||--o{ message_threads : discusses
  message_threads ||--o{ messages : holds
  clients ||--o{ follow_ups : schedules
  clients ||--o{ meetings : schedules
```

### 2.4 Operations

```mermaid
erDiagram
  clients ||--o{ projects : has
  projects ||--o{ project_members : staffs
  projects ||--o{ milestones : plans
  projects ||--o{ tasks : contains
  milestones ||--o{ tasks : groups
  tasks ||--o{ task_comments : discusses
  projects ||--o{ deliverables : produces
  projects ||--o{ documents : stores
  clients ||--o{ documents : stores
  deliverables ||--o{ approvals : requests
  organizations ||--o{ calendar_events : plans
```

### 2.5 Services

```mermaid
erDiagram
  organizations ||--o{ services : offers
  organizations ||--o{ packages : bundles
  packages ||--o{ package_services : includes
  services ||--o{ package_services : included
  clients ||--o{ subscriptions : buys
  packages ||--o{ subscriptions : sold_as
  subscriptions ||--o{ subscription_items : contains
  services ||--o{ subscription_items : references
```

### 2.6 Marketing

```mermaid
erDiagram
  clients ||--o{ campaigns : runs
  campaigns ||--o{ campaign_metrics : measures
  campaigns |o--o| ad_campaign_details : extends
  clients ||--o{ seo_projects : ranks
  seo_projects ||--o{ seo_keywords : tracks
  seo_keywords ||--o{ seo_rankings : history
  clients ||--o{ social_accounts : connects
  social_accounts ||--o{ social_posts : posts
  social_posts ||--o{ social_post_metrics : measures
  clients ||--o{ content_items : plans
  campaigns ||--o{ content_items : uses
```

### 2.7 Finance

```mermaid
erDiagram
  clients ||--o{ invoices : billed
  invoices ||--o{ invoice_items : contains
  invoices ||--o{ payments : paid_by
  clients ||--o{ payments : sends
  clients ||--o{ expenses : relates
  expense_categories ||--o{ expenses : classifies
  organizations ||--o{ transactions : ledger
  invoices ||--o{ transactions : posts
  payments ||--o{ transactions : posts
  expenses ||--o{ transactions : posts
  organizations ||--o{ revenue_targets : sets
```

### 2.8 Client portal

```mermaid
erDiagram
  clients ||--o{ client_users : logs_in
  clients ||--o{ support_requests : raises
  support_requests ||--o{ support_request_replies : replies
  clients ||--o{ approvals : decides
  clients ||--o{ deliverables : views
  clients ||--o{ invoices : views
```

## 3. Core tables

### organizations
`id`, `name`, `slug` (unique), `logo_url`, `email`, `phone`, `address`, `currency` (default `USD`), `timezone` (default `UTC`), `date_format` (default `MMM d, yyyy`), `invoice_prefix` (`INV`), `proposal_prefix` (`PROP`), `brand_color`, `created_at`, `updated_at`.
RLS: `ORG` (select). Update: `ORG:system.settings.manage`.

### profiles
`id` (= `auth.users.id`), `full_name`, `email`, `avatar_url`, `phone`, `job_title`, `created_at`, `updated_at`.
RLS: own row read/update. Opt-in internal directory read for co-members through `private.profiles_in_org(org)` (view).

### organization_members
`id`, `organization_id`, `user_id` → profiles, `role` (enum, see below), `department_id` nullable, `status` (`invited`, `active`, `suspended`, `deactivated`), `invited_by`, `invited_at`, `joined_at`, `created_at`, `updated_at`. Unique `(organization_id, user_id)`.
RLS: select `ORG` (basic profile view). Insert/update/delete `ORG:team.manage`. Role change needs `ORG:team.roles.manage`.

Enum `member_role`: `admin`, `manager`, `sales`, `developer`, `designer`, `marketing`, `accountant`.

### permissions (catalog, seeded)
`key` (pk, e.g. `leads.view`), `module`, `action`, `label`, `description`, `sort_order`.
RLS: `CATALOG` (select for signed-in users).

### role_permissions
`role` (`member_role`), `permission_key`, primary key `(role, permission_key)`.
RLS: `CATALOG` select. Write `ORG:system.permissions.manage` (admin only; org-level overrides handled by member overrides, not by editing defaults — defaults are global in v1).

### member_permissions
`organization_id`, `member_id`, `permission_key`, `effect` (`grant`, `deny`), `created_by`, `created_at`. Unique `(member_id, permission_key)`.
RLS: select `ORG:team.view` or own. Write `ORG:team.roles.manage`.

### departments
`id`, `organization_id`, `name`, `description`, `head_member_id` nullable, `created_at`, `updated_at`, `archived_at`. Unique `(organization_id, name)`.
RLS: select `ORG`, write `ORG:team.manage`.

### document_sequences
`organization_id`, `doc_type` (`invoice`, `proposal`, `client`, `project`, `lead`, `payment`, `expense`), `year` int, `last_number` int. PK `(organization_id, doc_type, year)`.
RLS: no direct access. Used only by `private.next_document_number`.

### notifications
`id`, `organization_id`, `user_id` → profiles, `type`, `title`, `body`, `link`, `module`, `entity_type`, `entity_id`, `read_at`, `created_at`.
RLS: select/update own rows only. Insert by trigger or definer function.

### activity_logs
`id`, `organization_id`, `actor_id` nullable (member), `actor_user_id` nullable (profile), `actor_role`, `module`, `action` (`create`, `update`, `delete`, `archive`, `convert`, `login`, `invite`, `approve`, `reject`, `void`, `payment`), `entity_type`, `entity_id`, `summary`, `changes` jsonb (old/new for changed fields), `created_at`.
RLS: select `ORG:system.activity.view`. No update or delete policy (append-only).

### integrations
`id`, `organization_id`, `provider`, `status` (`disconnected`, `connected`, `error`), `config` jsonb (non-secret only), `connected_by`, `connected_at`, `last_synced_at`, `last_error`, `created_at`, `updated_at`. Unique `(organization_id, provider)`.
RLS: select/write `ORG:system.integrations.manage`. Secrets are stored in Edge Function secrets, never here.

### revenue_targets
`id`, `organization_id`, `scope` (`company`, `member`), `member_id` nullable, `period_type` (`month`, `quarter`, `year`), `period_start`, `period_end`, `target_amount`, `currency`, `created_by`, `created_at`, `updated_at`. Unique `(organization_id, scope, member_id, period_type, period_start)`.
RLS: select `ORG:finance.view`, write `ORG:analytics.view` + admin/manager (enforced as `ORG:system.settings.manage` or manager role — final key: `pipeline.manage` for sales targets, see SECURITY.md).

## 4. Sales tables

### leads
`id`, `organization_id`, `lead_number` (text, unique per org), `first_name`, `last_name`, `company_name`, `email`, `phone`, `source` (`referral`, `website`, `social`, `ads`, `cold_outreach`, `event`, `other`), `status` (`new`, `contacted`, `qualified`, `proposal`, `negotiation`, `won`, `lost`, `converted`), `rating` (`hot`, `warm`, `cold`), `estimated_value`, `currency`, `owner_member_id`, `notes`, `lost_reason`, `converted_at`, `converted_by`, `converted_client_id` (unique, FK clients), `created_by`, `created_at`, `updated_at`, `archived_at`.
RLS: select `ORG:leads.view`, insert `ORG:leads.create`, update `ORG:leads.edit`, archive `ORG:leads.delete`. Conversion only through RPC.

### lead_activities
`id`, `organization_id`, `lead_id`, `type` (`note`, `call`, `email`, `meeting`, `status_change`, `assignment`, `conversion`, `system`), `summary`, `details`, `occurred_at`, `created_by`, `created_at`.
RLS: select `ORG:leads.view`, insert `ORG:leads.edit` (system rows via trigger). Append-only: no update/delete policy.

### follow_ups
`id`, `organization_id`, `title`, `notes`, `due_at`, `status` (`pending`, `done`, `cancelled`), `completed_at`, `lead_id` nullable, `client_id` nullable, `deal_id` nullable, `assigned_to_member_id`, `created_by`, `created_at`, `updated_at`. Check: at least one of `lead_id`, `client_id`, `deal_id` is not null.
RLS: select `ORG:followups.view`, write `ORG:followups.manage`. Sales sees all org follow-ups in v1 (team size is small).

### meetings
`id`, `organization_id`, `title`, `description`, `location`, `meeting_url`, `starts_at`, `ends_at`, `status` (`scheduled`, `completed`, `cancelled`), `outcome`, `lead_id` nullable, `client_id` nullable, `deal_id` nullable, `project_id` nullable, `created_by`, `created_at`, `updated_at`.
RLS: select `ORG:meetings.view`, write `ORG:meetings.manage`.

### meeting_attendees
`id`, `organization_id`, `meeting_id`, `member_id` nullable, `contact_id` nullable, `client_user_id` nullable, `name` nullable, `email` nullable, `status` (`invited`, `accepted`, `declined`, `attended`, `no_show`).
RLS: select `ORG:meetings.view`, write `ORG:meetings.manage`.

## 5. Pipeline and proposals tables

### pipeline_stages
`id`, `organization_id`, `name`, `position` int, `probability` int 0–100, `is_won` bool, `is_lost` bool, `color`, `created_at`, `updated_at`, `archived_at`.
Default stages on org create: New, Qualified, Proposal, Negotiation, Won, Lost.
RLS: select `ORG:pipeline.view`, write `ORG:pipeline.stages.manage`.

### deals
`id`, `organization_id`, `title`, `lead_id` nullable, `client_id` nullable, `stage_id`, `value`, `currency`, `expected_close_date`, `status` (`open`, `won`, `lost`), `owner_member_id`, `lost_reason`, `won_at`, `lost_at`, `created_by`, `created_at`, `updated_at`, `archived_at`. Check: `lead_id` or `client_id` not null.
RLS: select/write `ORG:pipeline.view` / `ORG:pipeline.manage`. Stage change also needs `pipeline.manage`.

### deal_stage_history
`id`, `organization_id`, `deal_id`, `from_stage_id` nullable, `to_stage_id`, `moved_by`, `moved_at`, `note`.
RLS: select `ORG:pipeline.view`. Insert via trigger only (append-only).

### proposals
`id`, `organization_id`, `proposal_number`, `title`, `deal_id` nullable, `lead_id` nullable, `client_id` nullable, `status` (`draft`, `sent`, `accepted`, `rejected`, `cancelled`), `issue_date`, `valid_until`, `sent_at`, `first_viewed_at`, `accepted_at`, `rejected_at`, `cancelled_at`, `public_token` uuid unique nullable (created on send), `public_token_expires_at`, `subtotal`, `discount_amount`, `tax_rate`, `tax_amount`, `total`, `currency`, `notes`, `terms`, `created_by`, `created_at`, `updated_at`, `archived_at`.
Derived display states: `viewed` (sent and `first_viewed_at` not null), `expired` (sent and `valid_until` < today and not accepted).
RLS: select `ORG:proposals.view`, write `ORG:proposals.manage`. Public access only through RPC by token.

### proposal_items
`id`, `organization_id`, `proposal_id` (on delete cascade), `service_id` nullable, `description`, `quantity`, `unit_price`, `amount` (generated: quantity × unit_price), `position`.
RLS: same as proposals through parent check.

## 6. Client tables

### clients
`id`, `organization_id`, `client_number`, `name`, `industry`, `website`, `email`, `phone`, `address`, `status` (`active`, `inactive`), `account_manager_member_id`, `source_lead_id` unique nullable, `converted_at`, `converted_by`, `onboarding_date`, `tags` text[], `internal_notes` (never exposed to portal), `created_by`, `created_at`, `updated_at`, `archived_at`.
RLS: select `ORG:clients.view` (portal users do not read this table directly; they use portal views), insert `ORG:clients.create`, update `ORG:clients.edit`, archive `ORG:clients.delete`.

### client_contacts
`id`, `organization_id`, `client_id`, `first_name`, `last_name`, `email`, `phone`, `job_title`, `is_primary` bool, `created_by`, `created_at`, `updated_at`, `archived_at`.
RLS: select `ORG:clients.view`, write `ORG:clients.edit`.

### client_users
`id`, `organization_id`, `client_id`, `user_id` → profiles (unique), `contact_id` nullable, `status` (`invited`, `active`, `suspended`), `invited_by`, `invited_at`, `created_at`, `updated_at`.
RLS: select own row; select/write `ORG:clients.edit` (internal). Portal user reads only own link.

### client_feedback
`id`, `organization_id`, `client_id`, `project_id` nullable, `rating` int 1–5, `category` (`general`, `project`, `service`, `support`, `billing`), `content`, `visibility` (`internal`, `client`), `submitted_by_member_id` nullable, `submitted_by_client_user_id` nullable, `created_at`, `updated_at`.
RLS: select `ORG:feedback.view` or portal own client when `visibility = 'client'`. Insert internal `ORG:feedback.manage`; portal insert own client (visibility forced to `client`).

### client_agreements
`id`, `organization_id`, `client_id`, `agreement_number`, `title`, `status` (`draft`, `active`, `expired`, `terminated`), `value`, `currency`, `starts_on`, `ends_on`, `signed_at`, `document_id` nullable, `notes`, `created_by`, `created_at`, `updated_at`, `archived_at`.
RLS: select `ORG:agreements.view`, write `ORG:agreements.manage`.

### message_threads
`id`, `organization_id`, `client_id`, `subject`, `visibility` (`internal`, `client`), `created_by`, `last_message_at`, `created_at`, `updated_at`.
RLS: select `ORG:messages.view`; portal select own client and `visibility = 'client'`. Write `ORG:messages.manage`.

### messages
`id`, `organization_id`, `client_id`, `thread_id`, `sender_member_id` nullable, `sender_client_user_id` nullable, `body`, `created_at`, `edited_at`, `deleted_at`. Check: exactly one sender set.
RLS: select by parent thread visibility and scope. Insert internal `ORG:messages.manage`; portal insert own client on a `client` thread. No hard delete (`deleted_at`).

## 7. Operations tables

### projects
`id`, `organization_id`, `project_number`, `name`, `client_id`, `description`, `status` (`planning`, `active`, `on_hold`, `review`, `completed`, `cancelled`), `priority` (`low`, `medium`, `high`, `urgent`), `start_date`, `due_date`, `completed_at`, `budget`, `currency`, `progress` int 0–100, `manager_member_id`, `created_by`, `created_at`, `updated_at`, `archived_at`.
RLS: select `ORG:projects.view` (portal: own client through portal view), write `ORG:projects.manage`, archive `ORG:projects.delete`.

### project_members
`id`, `organization_id`, `project_id`, `member_id`, `project_role` (`lead`, `member`, `reviewer`), `created_at`. Unique `(project_id, member_id)`.
RLS: select `ORG:projects.view`, write `ORG:projects.manage`.

### milestones
`id`, `organization_id`, `project_id`, `title`, `description`, `due_date`, `status` (`pending`, `in_progress`, `completed`, `missed`), `completed_at`, `position`, `created_by`, `created_at`, `updated_at`.
RLS: select `ORG:projects.view`, write `ORG:projects.manage` or `ORG:tasks.manage` on own project (policy checks `project_members`).

### tasks
`id`, `organization_id`, `project_id` nullable, `milestone_id` nullable, `client_id` nullable, `title`, `description`, `status` (`todo`, `in_progress`, `in_review`, `done`, `cancelled`), `priority` (`low`, `medium`, `high`, `urgent`), `start_date`, `due_date`, `estimated_hours`, `logged_hours`, `assignee_member_id`, `completed_at`, `position`, `created_by`, `created_at`, `updated_at`, `archived_at`.
RLS: select `ORG:tasks.view`. Developer, designer, marketing edit own tasks and tasks on projects where they are members. Admin, manager edit all (`ORG:tasks.manage` plus project member policy).

### task_comments
`id`, `organization_id`, `task_id`, `author_member_id`, `body`, `created_at`, `updated_at`, `deleted_at`.
RLS: select `ORG:tasks.view`, insert `ORG:tasks.view` (members who can see the task), edit/delete own comment only.

### calendar_events
`id`, `organization_id`, `title`, `description`, `starts_at`, `ends_at`, `all_day` bool, `type` (`meeting`, `task`, `milestone`, `content`, `project`, `other`), `location`, `color`, `meeting_id` nullable, `task_id` nullable, `milestone_id` nullable, `content_item_id` nullable, `project_id` nullable, `visibility` (`internal`, `client`), `created_by`, `created_at`, `updated_at`.
RLS: select `ORG:calendar.view`, write `ORG:calendar.manage`. Portal select own client `visibility = 'client'` events (via portal view).

### documents
`id`, `organization_id`, `client_id` nullable, `project_id` nullable, `folder` text, `name`, `description`, `storage_path` (unique), `mime_type`, `size_bytes`, `category` (`contract`, `proposal`, `invoice`, `brief`, `deliverable`, `asset`, `other`), `visibility` (`internal`, `client`), `current_version` int default 1, `uploaded_by_member`, `created_by`, `created_at`, `updated_at`, `archived_at`.
RLS: select `ORG:documents.view`, write `ORG:documents.manage`. Portal select own client and `visibility = 'client'` through portal view. Storage policy uses the same rule.

### deliverables
`id`, `organization_id`, `project_id`, `client_id`, `title`, `description`, `version` text, `status` (`draft`, `submitted`, `approved`, `changes_requested`), `document_id` nullable, `due_date`, `delivered_at`, `submitted_by`, `approved_at`, `approved_by_client_user`, `created_at`, `updated_at`.
RLS: select `ORG:tasks.view`, write `ORG:deliverables.manage`. Portal: own client through view. Portal approve through RPC `respond_deliverable`.

### approvals
`id`, `organization_id`, `client_id` nullable, `project_id` nullable, `deliverable_id` nullable, `title`, `description`, `status` (`pending`, `approved`, `rejected`, `cancelled`), `requested_by_member`, `decided_by_client_user`, `decided_at`, `decision_note`, `created_at`, `updated_at`.
RLS: select `ORG:projects.view`, write `ORG:approvals.manage`. Portal: own client through view; decide through RPC.

## 8. Services tables

### services
`id`, `organization_id`, `name`, `category`, `description`, `billing_type` (`one_time`, `monthly`, `quarterly`, `yearly`), `unit_price`, `currency`, `is_active`, `created_at`, `updated_at`, `archived_at`.
RLS: select `ORG:services.view`, write `ORG:services.manage`.

### packages
`id`, `organization_id`, `name`, `description`, `price`, `currency`, `billing_type`, `is_active`, `created_at`, `updated_at`, `archived_at`.
RLS: select `ORG:services.view`, write `ORG:services.manage`.

### package_services
`id`, `organization_id`, `package_id`, `service_id`, `quantity`. Unique `(package_id, service_id)`.
RLS: same as packages.

### subscriptions
`id`, `organization_id`, `client_id`, `package_id` nullable, `name`, `status` (`active`, `paused`, `cancelled`, `expired`), `billing_cycle` (`monthly`, `quarterly`, `yearly`), `price`, `currency`, `starts_on`, `ends_on`, `next_billing_date`, `auto_renew` bool, `notes`, `created_by`, `created_at`, `updated_at`, `archived_at`.
RLS: select `ORG:subscriptions.view`, write `ORG:subscriptions.manage`. Portal: own client through view.

### subscription_items
`id`, `organization_id`, `subscription_id`, `service_id` nullable, `description`, `quantity`, `unit_price`, `amount` generated.
RLS: same as subscriptions.

## 9. Marketing tables

### campaigns
`id`, `organization_id`, `client_id`, `name`, `channel` (`seo`, `social`, `ads`, `email`, `content`, `other`), `objective`, `status` (`planned`, `active`, `paused`, `completed`, `cancelled`), `starts_on`, `ends_on`, `budget`, `spend`, `currency`, `owner_member_id`, `created_by`, `created_at`, `updated_at`, `archived_at`.
RLS: select/write `ORG:ads.view` / `ORG:ads.manage` (marketing module key; see SECURITY.md).

### ad_campaign_details
`id`, `organization_id`, `campaign_id` unique, `platform` (`google_ads`, `meta`, `linkedin`, `tiktok`, `other`), `external_id`, `account_name`, `daily_budget`, `target_cpa`, `target_roas`, `created_at`, `updated_at`.
RLS: same as campaigns.

### campaign_metrics
`id`, `organization_id`, `campaign_id`, `metric_date`, `impressions`, `clicks`, `spend`, `leads`, `conversions`, `revenue`, `currency`, `created_at`. Unique `(campaign_id, metric_date)`.
RLS: select `ORG:ads.view`, write `ORG:ads.manage`.

### seo_projects
`id`, `organization_id`, `client_id`, `name`, `domain`, `status` (`active`, `paused`, `completed`), `owner_member_id`, `created_at`, `updated_at`, `archived_at`.
RLS: select/write `ORG:seo.view` / `ORG:seo.manage`.

### seo_keywords
`id`, `organization_id`, `seo_project_id`, `keyword`, `search_volume`, `difficulty`, `target_url`, `country`, `device` (`desktop`, `mobile`, `all`), `created_at`, `updated_at`, `archived_at`. Unique `(seo_project_id, keyword, country, device)`.
RLS: same as seo_projects.

### seo_rankings
`id`, `organization_id`, `keyword_id`, `checked_on` date, `position` int nullable, `url`, `created_at`. Unique `(keyword_id, checked_on)`.
RLS: select `ORG:seo.view`, write `ORG:seo.manage`.

### social_accounts
`id`, `organization_id`, `client_id`, `platform`, `handle`, `account_name`, `status` (`connected`, `disconnected`), `connected_by`, `created_at`, `updated_at`, `archived_at`.
RLS: select/write `ORG:social.view` / `ORG:social.manage`.

### social_posts
`id`, `organization_id`, `social_account_id`, `campaign_id` nullable, `platform`, `content`, `media_url`, `post_url`, `post_type` (`image`, `video`, `carousel`, `story`, `text`, `reel`, `other`), `status` (`draft`, `scheduled`, `published`, `failed`), `scheduled_at`, `published_at`, `created_by`, `created_at`, `updated_at`.
RLS: select/write `ORG:social.view` / `ORG:social.manage`.

### social_post_metrics
`id`, `organization_id`, `social_post_id`, `metric_date`, `impressions`, `reach`, `likes`, `comments`, `shares`, `clicks`, `created_at`. Unique `(social_post_id, metric_date)`.
RLS: select `ORG:social.view`, write `ORG:social.manage`.

### content_items
`id`, `organization_id`, `client_id` nullable, `campaign_id` nullable, `title`, `brief`, `content_type` (`blog`, `social`, `email`, `video`, `ad`, `other`), `channel`, `status` (`idea`, `draft`, `in_review`, `approved`, `scheduled`, `published`, `archived`), `planned_date`, `publish_date`, `owner_member_id`, `created_by`, `created_at`, `updated_at`, `archived_at`.
RLS: select/write `ORG:content.view` / `ORG:content.manage`.

## 10. Finance tables

### expense_categories
`id`, `organization_id`, `name`, `code`, `is_active`, `created_at`, `updated_at`. Unique `(organization_id, name)`.
RLS: select `ORG:finance.view`, write `ORG:finance.settings.manage`.

### invoices
`id`, `organization_id`, `invoice_number`, `client_id`, `project_id` nullable, `subscription_id` nullable, `status` (`draft`, `sent`, `viewed`, `partial`, `paid`, `void`), `issue_date`, `due_date`, `currency`, `subtotal`, `discount_amount`, `tax_rate`, `tax_amount`, `total`, `amount_paid` default 0, `notes`, `terms`, `sent_at`, `viewed_at`, `paid_at`, `voided_at`, `void_reason`, `created_by`, `created_at`, `updated_at`.
Derived: `balance_due = total - amount_paid`; `is_overdue = status in ('sent','partial','viewed') and due_date < current_date and balance_due > 0`.
RLS: select `ORG:invoices.view`, write `ORG:invoices.manage`. Portal: own client through view (internal `notes` not included — portal view has `client_notes` only).

### invoice_items
`id`, `organization_id`, `invoice_id` (on delete cascade), `service_id` nullable, `description`, `quantity`, `unit_price`, `amount` generated, `position`.
RLS: via parent invoice.

### payments
`id`, `organization_id`, `payment_number`, `invoice_id`, `client_id`, `amount`, `currency`, `method` (`bank_transfer`, `card`, `cash`, `check`, `other`), `reference`, `paid_at`, `notes`, `recorded_by`, `created_at`, `updated_at`, `voided_at`, `void_reason`.
RLS: select `ORG:payments.view`, insert/update `ORG:payments.manage`. No delete.

### expenses
`id`, `organization_id`, `expense_number`, `category_id`, `client_id` nullable, `project_id` nullable, `description`, `amount`, `tax_amount`, `currency`, `expense_date`, `receipt_document_id` nullable, `status` (`pending`, `approved`, `rejected`), `submitted_by_member`, `approved_by`, `approved_at`, `rejection_reason`, `created_at`, `updated_at`, `archived_at`.
RLS: select `ORG:expenses.view` or own rows. Insert any member with `ORG:expenses.create` (own). Approve/reject `ORG:expenses.approve`. Edit own while `pending`.

### transactions
`id`, `organization_id`, `transaction_date`, `type` (`income`, `expense`), `category` (`invoice_payment`, `expense`, `refund`, `adjustment`), `amount` (positive), `currency`, `client_id` nullable, `invoice_id` nullable, `payment_id` nullable, `expense_id` nullable, `project_id` nullable, `description`, `created_by`, `created_at`.
RLS: select `ORG:transactions.view`. Write only by triggers (append-only). Corrections add a reversing row.

### Audit and trigger rules

| Trigger | Table | Action |
| --- | --- | --- |
| `set_updated_at` | all mutable tables | set `updated_at = now()` |
| `notify_on_*` | leads, deals, tasks, support_requests, approvals | insert `notifications` for the owner or assignee |
| `log_activity` | core entities | insert `activity_logs` row (module, action, summary, changes) |
| `record_stage_move` | deals | insert `deal_stage_history` when `stage_id` changes; set `status`/`won_at`/`lost_at` from stage flags |
| `log_lead_status` | leads | insert `lead_activities` row on status or owner change |
| `assign_numbers` | leads, clients, projects, proposals, invoices, payments, expenses | set number from `private.next_document_number` when null |
| `apply_payment` | payments (after insert / on void) | recompute `invoices.amount_paid`, move status `sent → partial → paid` (never overrides `void`), insert `transactions` row |
| `post_expense` | expenses (after update to `approved`) | insert `transactions` row (expense) |
| `seed_defaults` | organizations (after insert) | add default pipeline stages and expense categories |

## 11. Client portal tables and views

### support_requests
`id`, `organization_id`, `client_id`, `request_number`, `subject`, `description`, `category` (`general`, `project`, `billing`, `technical`, `other`), `priority` (`low`, `medium`, `high`, `urgent`), `status` (`open`, `in_progress`, `waiting_on_client`, `resolved`, `closed`), `created_by_client_user`, `assigned_to_member` nullable, `created_at`, `updated_at`, `resolved_at`.
RLS: select internal `ORG:projects.view` or portal own client. Insert portal own client. Update internal `ORG:projects.view` (assign/status) or portal own client (reply, close own).

### support_request_replies
`id`, `organization_id`, `support_request_id`, `client_id`, `author_member_id` nullable, `author_client_user_id` nullable, `body`, `is_internal_note` bool default false, `created_at`.
RLS: internal select by support request access; portal select own client and `is_internal_note = false`. Insert by matching author.

### Portal views (all `security_invoker = true`)

| View | Source | Columns hidden from portal |
| --- | --- | --- |
| `portal_projects` | projects | `budget`, internal notes, `created_by` |
| `portal_milestones` | milestones | none internal |
| `portal_deliverables` | deliverables | internal `document_id` unless client-visible |
| `portal_documents` | documents | rows with `visibility = 'internal'` |
| `portal_invoices` | invoices | `created_by`, internal `notes` |
| `portal_invoice_items` | invoice_items | none |
| `portal_payments` | payments | `recorded_by` |
| `portal_approvals` | approvals | `requested_by_member` |
| `portal_subscriptions` | subscriptions | `notes` (internal column renamed in portal view as not present) |
| `portal_feedback` | client_feedback | rows with `visibility = 'internal'` |

All portal views filter by `client_id in (select current_client_ids())`.

### Portal RPCs

| RPC | Input | Effect |
| --- | --- | --- |
| `respond_deliverable(p_deliverable_id, p_decision, p_note)` | decision `approve` / `request_changes` | Checks portal ownership, updates deliverable, adds approval record, notification, activity log |
| `decide_approval(p_approval_id, p_decision, p_note)` | decision `approve` / `reject` | Checks ownership, updates approval, notification, activity log |
| `portal_create_support_request(...)` | subject, details | Insert with permission check and numbering |
| `portal_reply_support_request(...)` | id, body | Insert reply as client user |

## 12. Key database rules

### 12.1 Lead conversion (atomic)

`public.convert_lead_to_client(p_lead_id uuid, p_client_data jsonb, p_contact_data jsonb default null)` returns `uuid` (new client id). Steps:

1. `select ... for update` on the lead row.
2. Check `has_org_permission(lead.organization_id, 'leads.convert')`.
3. If `converted_at is not null` or `converted_client_id is not null`, raise `LEAD_ALREADY_CONVERTED`.
4. Validate required client fields from `p_client_data` (name, status, and so on) with a database check.
5. Insert `clients` with `source_lead_id = p_lead_id`, `converted_at = now()`, `converted_by = current member`, number from sequence.
6. If `p_contact_data` is present, insert the primary `client_contacts` row.
7. Update `leads` set `status = 'converted'`, `converted_at`, `converted_by`, `converted_client_id`.
8. Insert `lead_activities` row type `conversion` with the new client id.
9. Insert `activity_logs` row.
10. Return the new client id.

Protection: `clients.source_lead_id` unique and `leads.converted_client_id` unique block duplicates even under race conditions. A lead with status `converted` cannot return to an open status by the normal update policy (check constraint / trigger).

### 12.2 Client record updates

- A lead stays in the `leads` table. Nothing is deleted. Its `lead_activities` and related `follow_ups` and `meetings` stay linked to the lead id.
- The client shows the source lead and conversion date from `clients.source_lead_id` and `clients.converted_at`.
- Deals linked to a converted lead are not moved by the RPC. The user links them to the client in the UI (Phase 6) and receives a reminder on the lead page.

### 12.3 Invoice and payment rules

- Payments insert rows only. `apply_payment` recomputes `amount_paid = sum(non-void payments)` and sets status: `paid` when balance ≤ 0, `partial` when `0 < amount_paid < total`, back to `sent` when `amount_paid = 0` (and not `viewed`).
- Voiding a payment inserts a reversing ledger row and recomputes the invoice. Voiding an invoice marks status `void`; payments on it must be voided first.
- A `draft` invoice has no ledger rows. Ledger row is written when the payment is recorded, not when the invoice is sent.
- Totals are stored on the invoice (recomputed by trigger from items: `subtotal = sum(items.amount)`, `total = subtotal - discount + tax`).
- Currency is single per document in v1. No multi-currency conversion.

### 12.4 Proposal rules

- Sending sets `status = 'sent'`, `sent_at`, and a new `public_token` with expiry.
- First public view sets `first_viewed_at` (status stays `sent`).
- Accept/reject happen by portal or public token RPC. Accepted sets `status = 'accepted'`, `accepted_at`.
- Accepting a proposal can create or update a deal to `won` only when the user clicks "Mark deal won" (no hidden side effect in Phase 6).
- A `draft`, `accepted`, `rejected`, or `cancelled` proposal cannot be edited by normal update; only `draft` can be edited.

### 12.5 Numbering

`private.next_document_number(org, doc_type)` uses `insert ... on conflict do update set last_number = last_number + 1 returning last_number` on `document_sequences`. Format: `{prefix}-{year}-{0001}`. Prefix from organization settings for invoices and proposals; fixed for others (`LEAD`, `CLT`, `PRJ`, `PAY`, `EXP`). Number is set by trigger when null, so draft documents still get a final, unique number.

## 13. Migrations map

| Migration | Phase | Content |
| --- | --- | --- |
| `0001_foundation` | 2 | enums, `organizations`, `profiles`, `organization_members`, `permissions`, `role_permissions`, `member_permissions`, `departments`, `document_sequences`, `private` helpers, `set_updated_at`, auth trigger to create profile on user create, base RLS, seed permission catalog and role defaults |
| `0002_core_system` | 3 | `notifications`, `activity_logs`, `integrations`, `log_activity`, org settings columns, invite flow support |
| `0003_sales_leads` | 4 | `leads`, `lead_activities`, `follow_ups`, `meetings`, `meeting_attendees`, triggers, RLS |
| `0004_clients` | 5 | `clients`, `client_contacts`, `client_feedback`, `client_agreements`, `message_threads`, `messages`, `documents` (table + storage bucket policies), `convert_lead_to_client`, RLS |
| `0005_pipeline_proposals` | 6 | `pipeline_stages`, `deals`, `deal_stage_history`, `proposals`, `proposal_items`, `revenue_targets`, proposal token RPCs |
| `0006_services` | 7 | `services`, `packages`, `package_services`, `subscriptions`, `subscription_items` |
| `0007_operations` | 8 | `projects`, `project_members`, `milestones`, `tasks`, `task_comments`, `calendar_events`, `deliverables`, `approvals` (documents expanded) |
| `0008_finance` | 9 | `expense_categories`, `invoices`, `invoice_items`, `payments`, `expenses`, `transactions`, finance triggers, finance views |
| `0009_marketing` | 10 | `campaigns`, `ad_campaign_details`, `campaign_metrics`, `seo_projects`, `seo_keywords`, `seo_rankings`, `social_accounts`, `social_posts`, `social_post_metrics`, `content_items` |
| `0010_portal` | 11 | `client_users`, `support_requests`, `support_request_replies`, portal views, portal RPCs, portal RLS |
| `0011_automation` | 12 | `workflows`, `workflow_runs` |
| `0012_analytics` | 13 | dashboard and analytics views/RPCs, workload and performance views |

Every migration has: up SQL, RLS policies, grants, and regenerated `database.ts`. Migration files live in `supabase/migrations/`. Test files for RLS live in `supabase/tests/` (pgTAP).

## 14. Storage buckets

| Bucket | Public | Path pattern | Policy |
| --- | --- | --- | --- |
| `avatars` | yes | `{user_id}/{file}` | Read public. Write own folder only. |
| `documents` | no | `{organization_id}/internal/{client_id}/{project_id}/{file}` or `{organization_id}/client/{client_id}/{project_id}/{file}` | Internal read: `documents.view` + path org = member org. Client read: portal user of `client_id` and path has `/client/`. Write: internal `documents.manage` only. Project level adds a check that member can view the project. |
| `receipts` | no | `{organization_id}/{member_id}/{file}` | Own read/write; `expenses.view` read for approvers. |

All private files are served by short-lived signed URLs (default 60 minutes). No public URLs for client files.

## 15. Seed data

| Seed | When | Content |
| --- | --- | --- |
| Permission catalog | migration `0001` | All keys from `SECURITY.md` |
| Role defaults | migration `0001` | Matrix from `SECURITY.md` |
| Bootstrap org and admin | manual setup script (not a migration) | One org, one admin user via Supabase Auth invite |
| Default pipeline stages | trigger on org create | New, Qualified, Proposal, Negotiation, Won, Lost |
| Default expense categories | trigger on org create | Software, Advertising, Contractors, Office, Travel, Equipment, Other |
| Demo data | dev only, `supabase/seed.sql` or script | Small demo set marked `is_demo`, never run in production |

## 16. Future tables (not in current phases)

- `workflows`, `workflow_runs` (Phase 12): `id`, `organization_id`, `name`, `trigger_type`, `trigger_config jsonb`, `action_type`, `action_config jsonb`, `is_active`, `created_by`; runs: `workflow_id`, `status`, `started_at`, `finished_at`, `log jsonb`.
- `document_versions` (only if version history is requested): `document_id`, `version`, `storage_path`, `uploaded_by_member`, `created_at`.
- `client_portal_invites` (if token-based portal invites are added later).
- `integration_sync_logs` (Phase 12): sync result per provider and run.

## 17. Index plan (minimum)

- Every table: index on `organization_id` (and composite with common filter columns).
- `leads (organization_id, status, owner_member_id)`, unique `(organization_id, lead_number)`, unique `converted_client_id`.
- `clients`: unique `(organization_id, client_number)`, unique `source_lead_id`, index `(organization_id, status)`.
- `follow_ups (organization_id, status, due_at)`, `meetings (organization_id, starts_at)`.
- `deals (organization_id, stage_id)`, `proposals (organization_id, status)`, `public_token` unique.
- `tasks (organization_id, status, assignee_member_id, due_date)`, `projects (organization_id, client_id, status)`.
- `invoices (organization_id, client_id, status, due_date)`, `payments (organization_id, invoice_id)`, `transactions (organization_id, transaction_date)`.
- `notifications (user_id, read_at)`, `activity_logs (organization_id, created_at desc)`.
- `documents (organization_id, client_id, project_id)`.
- Metric tables: unique date keys listed above.
- Full-text or trigram index on `clients.name`, `leads.company_name`, `leads.email` for search (optional, Phase 13).

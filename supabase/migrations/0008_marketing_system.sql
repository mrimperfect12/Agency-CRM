-- ============================================================
-- Agency OS · Phase 3 · 0008 marketing + system
-- campaigns, social_accounts, social_posts, seo_reports,
-- notifications, audit_logs, support_requests.
-- ============================================================

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  client_id uuid,
  name text not null check (length(btrim(name)) between 1 and 200),
  channel text not null default 'other' check (channel in ('seo', 'social', 'ads', 'email', 'content', 'other')),
  objective text,
  status text not null default 'planned' check (status in ('planned', 'active', 'paused', 'completed', 'cancelled')),
  starts_on date,
  ends_on date,
  budget numeric(14,2) not null default 0 check (budget >= 0),
  spend numeric(14,2) not null default 0 check (spend >= 0 and spend <= budget),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  owner_member_id uuid,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (organization_id, id),
  constraint campaigns_client_fk foreign key (organization_id, client_id)
    references public.clients(organization_id, id),
  constraint campaigns_owner_fk foreign key (organization_id, owner_member_id)
    references public.organization_members(organization_id, id),
  constraint campaigns_creator_fk foreign key (organization_id, created_by)
    references public.organization_members(organization_id, id),
  constraint campaigns_dates_check check (ends_on is null or starts_on is null or ends_on >= starts_on)
);

create index campaigns_org_client_status_idx on public.campaigns (organization_id, client_id, status);

create table public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  client_id uuid,
  platform text not null check (platform in ('instagram', 'facebook', 'linkedin', 'x', 'tiktok', 'youtube', 'other')),
  handle text not null check (length(btrim(handle)) between 1 and 120),
  account_name text,
  status text not null default 'connected' check (status in ('connected', 'disconnected')),
  connected_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (organization_id, client_id, platform, handle),
  unique (organization_id, id),
  constraint social_accounts_client_fk foreign key (organization_id, client_id)
    references public.clients(organization_id, id),
  constraint social_accounts_connected_by_fk foreign key (organization_id, connected_by)
    references public.organization_members(organization_id, id)
);

create table public.social_posts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  social_account_id uuid not null,
  campaign_id uuid,
  content text not null check (length(btrim(content)) between 1 and 4000),
  media_url text,
  post_url text,
  post_type text not null default 'text' check (post_type in ('image', 'video', 'carousel', 'story', 'text', 'reel', 'other')),
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'published', 'failed')),
  scheduled_at timestamptz,
  published_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  constraint social_posts_account_fk foreign key (organization_id, social_account_id)
    references public.social_accounts(organization_id, id) on delete cascade,
  constraint social_posts_campaign_fk foreign key (organization_id, campaign_id)
    references public.campaigns(organization_id, id),
  constraint social_posts_creator_fk foreign key (organization_id, created_by)
    references public.organization_members(organization_id, id)
);

create index social_posts_account_idx on public.social_posts (social_account_id, status, scheduled_at);

create table public.seo_reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  client_id uuid,
  campaign_id uuid,
  title text not null check (length(btrim(title)) between 1 and 200),
  period_start date not null,
  period_end date not null,
  domain text,
  keywords_tracked integer not null default 0 check (keywords_tracked >= 0),
  avg_position numeric(6,2),
  organic_traffic integer not null default 0 check (organic_traffic >= 0),
  backlinks integer not null default 0 check (backlinks >= 0),
  notes text,
  report_data jsonb not null default '{}'::jsonb,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  constraint seo_reports_client_fk foreign key (organization_id, client_id)
    references public.clients(organization_id, id),
  constraint seo_reports_campaign_fk foreign key (organization_id, campaign_id)
    references public.campaigns(organization_id, id),
  constraint seo_reports_creator_fk foreign key (organization_id, created_by)
    references public.organization_members(organization_id, id),
  constraint seo_reports_period_check check (period_end >= period_start)
);

create index seo_reports_client_idx on public.seo_reports (client_id, period_end desc);

-- ---------- notifications ----------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null default 'system',
  title text not null check (length(btrim(title)) between 1 and 240),
  body text,
  link text,
  module text,
  entity_type text,
  entity_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (organization_id, id)
);

create index notifications_user_read_created_idx on public.notifications (user_id, read_at, created_at desc);

-- ---------- audit logs (append-only) ----------
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  actor_user_id uuid references public.profiles(id) on delete set null,
  actor_member_id uuid,
  actor_role text,
  module text not null,
  action text not null check (action in ('create', 'update', 'delete', 'archive', 'convert', 'login', 'invite', 'approve', 'reject', 'void', 'payment', 'status_change')),
  entity_type text,
  entity_id uuid,
  summary text not null check (length(btrim(summary)) between 1 and 1000),
  changes jsonb,
  created_at timestamptz not null default now(),
  unique (organization_id, id)
);

create index audit_logs_org_created_idx on public.audit_logs (organization_id, created_at desc);
create index audit_logs_org_module_idx on public.audit_logs (organization_id, module, created_at desc);

-- ---------- support requests ----------
create table public.support_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  client_id uuid not null,
  request_number text,
  subject text not null check (length(btrim(subject)) between 1 and 240),
  description text not null check (length(btrim(description)) between 1 and 4000),
  category text not null default 'general' check (category in ('general', 'project', 'billing', 'technical', 'other')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  status text not null default 'open' check (status in ('open', 'in_progress', 'waiting_on_client', 'resolved', 'closed')),
  created_by_client_user uuid,
  created_by_member uuid,
  assigned_to_member uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, request_number),
  constraint support_requests_client_fk foreign key (organization_id, client_id)
    references public.clients(organization_id, id),
  constraint support_requests_client_user_fk foreign key (organization_id, created_by_client_user)
    references public.client_users(organization_id, id),
  constraint support_requests_member_fk foreign key (organization_id, created_by_member)
    references public.organization_members(organization_id, id),
  constraint support_requests_assignee_fk foreign key (organization_id, assigned_to_member)
    references public.organization_members(organization_id, id),
  constraint support_requests_author_check check (num_nonnulls(created_by_client_user, created_by_member) = 1)
);

create index support_requests_org_status_idx on public.support_requests (organization_id, status, priority);
create index support_requests_client_idx on public.support_requests (client_id, status);

-- ---------- triggers ----------
create trigger campaigns_set_updated_at before update on public.campaigns
  for each row execute function private.set_updated_at();
create trigger social_accounts_set_updated_at before update on public.social_accounts
  for each row execute function private.set_updated_at();
create trigger social_posts_set_updated_at before update on public.social_posts
  for each row execute function private.set_updated_at();
create trigger seo_reports_set_updated_at before update on public.seo_reports
  for each row execute function private.set_updated_at();
create trigger support_requests_assign_number before insert on public.support_requests
  for each row execute function private.assign_document_number('request_number', 'support');
create trigger support_requests_set_updated_at before update on public.support_requests
  for each row execute function private.set_updated_at();
create trigger support_requests_prevent_org_change before update on public.support_requests
  for each row execute function private.prevent_org_change();

-- notification update guard: only read_at (and updated_at) may change
create or replace function private.guard_notification_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id
     or new.organization_id is distinct from old.organization_id
     or new.type is distinct from old.type
     or new.title is distinct from old.title
     or new.body is distinct from old.body
     or new.link is distinct from old.link
     or new.module is distinct from old.module
     or new.entity_type is distinct from old.entity_type
     or new.entity_id is distinct from old.entity_id
     or new.created_at is distinct from old.created_at then
    raise exception 'NOTIFICATION_IMMUTABLE' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger notifications_guard_update before update on public.notifications
  for each row execute function private.guard_notification_update();

-- ---------- RLS ----------
alter table public.campaigns enable row level security;
alter table public.campaigns force row level security;
alter table public.social_accounts enable row level security;
alter table public.social_accounts force row level security;
alter table public.social_posts enable row level security;
alter table public.social_posts force row level security;
alter table public.seo_reports enable row level security;
alter table public.seo_reports force row level security;
alter table public.notifications enable row level security;
alter table public.notifications force row level security;
alter table public.audit_logs enable row level security;
alter table public.audit_logs force row level security;
alter table public.support_requests enable row level security;
alter table public.support_requests force row level security;

create policy campaigns_select on public.campaigns
  for select to authenticated
  using (
    private.has_org_permission(organization_id, 'ads.view')
    or private.has_org_permission(organization_id, 'seo.view')
    or private.has_org_permission(organization_id, 'social.view')
    or private.has_org_permission(organization_id, 'content.view')
    or client_id in (select private.current_client_ids())
  );
create policy campaigns_insert on public.campaigns
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'ads.manage')
    or private.has_org_permission(organization_id, 'seo.manage')
    or private.has_org_permission(organization_id, 'social.manage')
    or private.has_org_permission(organization_id, 'content.manage')
  );
create policy campaigns_update on public.campaigns
  for update to authenticated
  using (
    private.has_org_permission(organization_id, 'ads.manage')
    or private.has_org_permission(organization_id, 'seo.manage')
    or private.has_org_permission(organization_id, 'social.manage')
    or private.has_org_permission(organization_id, 'content.manage')
  )
  with check (
    private.has_org_permission(organization_id, 'ads.manage')
    or private.has_org_permission(organization_id, 'seo.manage')
    or private.has_org_permission(organization_id, 'social.manage')
    or private.has_org_permission(organization_id, 'content.manage')
  );

create policy social_accounts_select on public.social_accounts
  for select to authenticated
  using (private.has_org_permission(organization_id, 'social.view'));
create policy social_accounts_insert on public.social_accounts
  for insert to authenticated with check (private.has_org_permission(organization_id, 'social.manage'));
create policy social_accounts_update on public.social_accounts
  for update to authenticated
  using (private.has_org_permission(organization_id, 'social.manage'))
  with check (private.has_org_permission(organization_id, 'social.manage'));

create policy social_posts_select on public.social_posts
  for select to authenticated using (private.has_org_permission(organization_id, 'social.view'));
create policy social_posts_insert on public.social_posts
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'social.manage')
    and created_by = private.current_member_id(organization_id)
  );
create policy social_posts_update on public.social_posts
  for update to authenticated
  using (private.has_org_permission(organization_id, 'social.manage'))
  with check (private.has_org_permission(organization_id, 'social.manage'));

create policy seo_reports_select on public.seo_reports
  for select to authenticated
  using (
    private.has_org_permission(organization_id, 'seo.view')
    or client_id in (select private.current_client_ids())
  );
create policy seo_reports_insert on public.seo_reports
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'seo.manage')
    and created_by = private.current_member_id(organization_id)
  );
create policy seo_reports_update on public.seo_reports
  for update to authenticated
  using (private.has_org_permission(organization_id, 'seo.manage'))
  with check (private.has_org_permission(organization_id, 'seo.manage'));

create policy notifications_select_own on public.notifications
  for select to authenticated using (user_id = auth.uid());
create policy notifications_update_own on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy audit_logs_select on public.audit_logs
  for select to authenticated using (private.has_org_permission(organization_id, 'system.activity.view'));

create policy support_requests_select on public.support_requests
  for select to authenticated
  using (
    private.has_org_permission(organization_id, 'projects.view')
    or client_id in (select private.current_client_ids())
  );
create policy support_requests_insert_internal on public.support_requests
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'projects.view')
    and created_by_member = private.current_member_id(organization_id)
  );
create policy support_requests_insert_portal on public.support_requests
  for insert to authenticated
  with check (
    client_id in (select private.current_client_ids())
    and created_by_client_user in (select private.current_client_user_ids())
  );
create policy support_requests_update on public.support_requests
  for update to authenticated
  using (
    private.has_org_permission(organization_id, 'projects.view')
    or client_id in (select private.current_client_ids())
  )
  with check (
    private.has_org_permission(organization_id, 'projects.view')
    or client_id in (select private.current_client_ids())
  );
-- audit_logs and notifications are append-only; no insert/update/delete policies for end users.
-- log_activity helper (security definer) inserts audit rows.
create or replace function private.log_activity(
  p_org uuid,
  p_module text,
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_summary text,
  p_changes jsonb default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_logs (organization_id, actor_user_id, actor_member_id, actor_role, module, action, entity_type, entity_id, summary, changes)
  values (
    p_org,
    auth.uid(),
    private.current_member_id(p_org),
    (select m.role from public.organization_members m where m.user_id = auth.uid() and m.organization_id = p_org and m.status = 'active' limit 1),
    p_module,
    p_action,
    p_entity_type,
    p_entity_id,
    p_summary,
    p_changes
  );
end;
$$;

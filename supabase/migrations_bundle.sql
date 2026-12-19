-- ============================================================
-- Agency OS · Phase 3 · 0001 foundation
-- Organizations, identity, access-control tables, RLS helpers.
-- ============================================================

create extension if not exists pgcrypto;
create schema if not exists private;

-- ---------- generic trigger helpers ----------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function private.prevent_org_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.organization_id is distinct from old.organization_id then
    raise exception 'ORGANIZATION_ID_IMMUTABLE' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- ---------- organizations ----------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$'),
  logo_url text,
  email text,
  phone text,
  address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_settings (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  timezone text not null default 'UTC',
  date_format text not null default 'MMM d, yyyy',
  invoice_prefix text not null default 'INV' check (invoice_prefix ~ '^[A-Z0-9]{1,6}$'),
  proposal_prefix text not null default 'PROP' check (proposal_prefix ~ '^[A-Z0-9]{1,6}$'),
  brand_color text not null default '#4c50d8',
  default_tax_rate numeric(5,2) not null default 0 check (default_tax_rate between 0 and 100),
  fiscal_year_start_month smallint not null default 1 check (fiscal_year_start_month between 1 and 12),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger organizations_set_updated_at before update on public.organizations
  for each row execute function private.set_updated_at();
create trigger organization_settings_set_updated_at before update on public.organization_settings
  for each row execute function private.set_updated_at();

-- ---------- profiles (1:1 with auth.users) ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  avatar_url text,
  phone text,
  job_title text,
  is_portal_user boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, avatar_url, is_portal_user)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email,
    new.raw_user_meta_data ->> 'avatar_url',
    coalesce((new.raw_user_meta_data ->> 'is_portal_user')::boolean, false)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- departments ----------
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 100),
  description text,
  head_member_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (organization_id, name),
  unique (organization_id, id)
);

-- ---------- organization members ----------
create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('admin', 'manager', 'sales', 'developer', 'designer', 'marketing', 'accountant')),
  department_id uuid,
  status text not null default 'active' check (status in ('invited', 'active', 'suspended', 'deactivated')),
  invited_by uuid references public.organization_members(id),
  invited_at timestamptz,
  joined_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id),
  unique (organization_id, id),
  constraint organization_members_department_fk
    foreign key (organization_id, department_id) references public.departments(organization_id, id)
);

alter table public.departments
  add constraint departments_head_member_fk
  foreign key (organization_id, head_member_id) references public.organization_members(organization_id, id);

create index organization_members_user_idx on public.organization_members (user_id);
create index organization_members_org_status_idx on public.organization_members (organization_id, status);

create trigger departments_set_updated_at before update on public.departments
  for each row execute function private.set_updated_at();
create trigger organization_members_set_updated_at before update on public.organization_members
  for each row execute function private.set_updated_at();

create or replace function private.guard_member_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.organization_id is distinct from old.organization_id or new.user_id is distinct from old.user_id then
    raise exception 'MEMBER_IDENTITY_IMMUTABLE' using errcode = 'P0001';
  end if;
  if new.role is distinct from old.role
     and not private.has_org_permission(old.organization_id, 'team.roles.manage') then
    raise exception 'ROLE_CHANGE_FORBIDDEN' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger organization_members_guard_change before update on public.organization_members
  for each row execute function private.guard_member_change();

-- ---------- employee details ----------
create table public.employee_details (
  member_id uuid primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  employee_code text,
  employment_type text not null default 'full_time' check (employment_type in ('full_time', 'part_time', 'contract', 'intern')),
  hired_on date,
  date_of_birth date,
  address text,
  emergency_contact_name text,
  emergency_contact_phone text,
  skills text[] not null default '{}',
  weekly_capacity_hours numeric(5,2) not null default 40 check (weekly_capacity_hours between 0 and 168),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, employee_code),
  constraint employee_details_member_fk
    foreign key (organization_id, member_id) references public.organization_members(organization_id, id) on delete cascade
);

create trigger employee_details_set_updated_at before update on public.employee_details
  for each row execute function private.set_updated_at();

-- ---------- permissions ----------
create table public.permissions (
  key text primary key,
  module text not null,
  action text not null,
  label text not null,
  description text,
  sort_order integer not null default 0
);

create table public.role_permissions (
  role text not null check (role in ('admin', 'manager', 'sales', 'developer', 'designer', 'marketing', 'accountant')),
  permission_key text not null references public.permissions(key) on delete cascade,
  primary key (role, permission_key)
);

create table public.member_permissions (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  member_id uuid not null,
  permission_key text not null references public.permissions(key) on delete cascade,
  effect text not null check (effect in ('grant', 'deny')),
  created_by uuid,
  created_at timestamptz not null default now(),
  primary key (member_id, permission_key),
  constraint member_permissions_member_fk
    foreign key (organization_id, member_id) references public.organization_members(organization_id, id) on delete cascade,
  constraint member_permissions_creator_fk
    foreign key (organization_id, created_by) references public.organization_members(organization_id, id)
);

create index member_permissions_org_idx on public.member_permissions (organization_id);

-- ---------- document sequences (internal only) ----------
create table public.document_sequences (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  doc_type text not null,
  year integer not null check (year between 2000 and 2200),
  last_number integer not null default 0 check (last_number >= 0),
  primary key (organization_id, doc_type, year)
);

-- ============================================================
-- RLS helper functions (security definer, fixed search_path)
-- ============================================================
create or replace function private.is_org_member(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members m
    where m.user_id = auth.uid() and m.organization_id = p_org and m.status = 'active'
  );
$$;

create or replace function private.current_member_id(p_org uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.id from public.organization_members m
  where m.user_id = auth.uid() and m.organization_id = p_org and m.status = 'active'
  limit 1;
$$;

create or replace function private.has_org_permission(p_org uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case
      when m.role = 'admin' then true
      when mp.effect = 'deny' then false
      when mp.effect = 'grant' then true
      else exists (
        select 1 from public.role_permissions rp
        where rp.role = m.role and rp.permission_key = p_permission
      )
    end
    from public.organization_members m
    left join public.member_permissions mp
      on mp.member_id = m.id and mp.permission_key = p_permission
    where m.user_id = auth.uid() and m.organization_id = p_org and m.status = 'active'
    limit 1
  ), false);
$$;

create or replace function private.is_admin(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members m
    where m.user_id = auth.uid() and m.organization_id = p_org and m.role = 'admin' and m.status = 'active'
  );
$$;

create or replace function private.shares_org(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members me
    join public.organization_members other on other.organization_id = me.organization_id
    where me.user_id = auth.uid() and me.status = 'active'
      and other.user_id = p_user and other.status <> 'deactivated'
  );
$$;

create or replace function private.can_manage_profile(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members m
    where m.user_id = p_user and private.has_org_permission(m.organization_id, 'team.manage')
  );
$$;

create or replace function private.is_own_member(p_member uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members m
    where m.id = p_member and m.user_id = auth.uid() and m.status = 'active'
  );
$$;

create or replace function private.next_document_number(p_org uuid, p_doc_type text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prefix text;
  v_year integer := extract(year from now())::integer;
  v_num integer;
begin
  select case p_doc_type
    when 'invoice' then coalesce((select invoice_prefix from public.organization_settings where organization_id = p_org), 'INV')
    when 'proposal' then coalesce((select proposal_prefix from public.organization_settings where organization_id = p_org), 'PROP')
    when 'lead' then 'LEAD'
    when 'client' then 'CLT'
    when 'project' then 'PRJ'
    when 'payment' then 'PAY'
    when 'expense' then 'EXP'
    when 'agreement' then 'AGR'
    when 'support' then 'SUP'
    else upper(left(regexp_replace(p_doc_type, '[^a-zA-Z]', '', 'g'), 4))
  end into v_prefix;

  insert into public.document_sequences (organization_id, doc_type, year, last_number)
  values (p_org, p_doc_type, v_year, 1)
  on conflict (organization_id, doc_type, year)
  do update set last_number = public.document_sequences.last_number + 1
  returning last_number into v_num;

  return v_prefix || '-' || v_year || '-' || lpad(v_num::text, 4, '0');
end;
$$;

-- ============================================================
-- Row Level Security
-- ============================================================
alter table public.organizations enable row level security;
alter table public.organizations force row level security;
alter table public.organization_settings enable row level security;
alter table public.organization_settings force row level security;
alter table public.profiles enable row level security;
alter table public.profiles force row level security;
alter table public.departments enable row level security;
alter table public.departments force row level security;
alter table public.organization_members enable row level security;
alter table public.organization_members force row level security;
alter table public.employee_details enable row level security;
alter table public.employee_details force row level security;
alter table public.permissions enable row level security;
alter table public.permissions force row level security;
alter table public.role_permissions enable row level security;
alter table public.role_permissions force row level security;
alter table public.member_permissions enable row level security;
alter table public.member_permissions force row level security;
alter table public.document_sequences enable row level security;
alter table public.document_sequences force row level security;

-- organizations
create policy organizations_select_member on public.organizations
  for select to authenticated using (private.is_org_member(id));
create policy organizations_update_admin on public.organizations
  for update to authenticated
  using (private.has_org_permission(id, 'system.settings.manage'))
  with check (private.has_org_permission(id, 'system.settings.manage'));

-- organization_settings
create policy organization_settings_select_member on public.organization_settings
  for select to authenticated using (private.is_org_member(organization_id));
create policy organization_settings_update_admin on public.organization_settings
  for update to authenticated
  using (private.has_org_permission(organization_id, 'system.settings.manage'))
  with check (private.has_org_permission(organization_id, 'system.settings.manage'));

-- profiles
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = auth.uid());
create policy profiles_select_co_members on public.profiles
  for select to authenticated using (private.shares_org(id));
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_update_managed on public.profiles
  for update to authenticated
  using (private.can_manage_profile(id)) with check (private.can_manage_profile(id));

-- departments
create policy departments_select_member on public.departments
  for select to authenticated using (private.is_org_member(organization_id));
create policy departments_insert_manage on public.departments
  for insert to authenticated with check (private.has_org_permission(organization_id, 'team.manage'));
create policy departments_update_manage on public.departments
  for update to authenticated
  using (private.has_org_permission(organization_id, 'team.manage'))
  with check (private.has_org_permission(organization_id, 'team.manage'));

-- organization_members
create policy organization_members_select_member on public.organization_members
  for select to authenticated using (private.is_org_member(organization_id) or user_id = auth.uid());
create policy organization_members_insert_manage on public.organization_members
  for insert to authenticated with check (private.has_org_permission(organization_id, 'team.manage'));
create policy organization_members_update_manage on public.organization_members
  for update to authenticated
  using (private.has_org_permission(organization_id, 'team.manage'))
  with check (private.has_org_permission(organization_id, 'team.manage'));

-- employee_details
create policy employee_details_select_team on public.employee_details
  for select to authenticated
  using (private.has_org_permission(organization_id, 'team.view') or private.is_own_member(member_id));
create policy employee_details_insert_manage on public.employee_details
  for insert to authenticated with check (private.has_org_permission(organization_id, 'team.manage'));
create policy employee_details_update_manage on public.employee_details
  for update to authenticated
  using (private.has_org_permission(organization_id, 'team.manage') or private.is_own_member(member_id))
  with check (private.has_org_permission(organization_id, 'team.manage') or private.is_own_member(member_id));

-- permissions / role_permissions (catalog: read-only for signed-in users)
create policy permissions_select_authenticated on public.permissions
  for select to authenticated using (true);
create policy role_permissions_select_authenticated on public.role_permissions
  for select to authenticated using (true);

-- member_permissions
create policy member_permissions_select_team on public.member_permissions
  for select to authenticated
  using (private.has_org_permission(organization_id, 'team.view') or private.is_own_member(member_id));
create policy member_permissions_insert_admin on public.member_permissions
  for insert to authenticated with check (private.has_org_permission(organization_id, 'team.roles.manage'));
create policy member_permissions_update_admin on public.member_permissions
  for update to authenticated
  using (private.has_org_permission(organization_id, 'team.roles.manage'))
  with check (private.has_org_permission(organization_id, 'team.roles.manage'));
create policy member_permissions_delete_admin on public.member_permissions
  for delete to authenticated using (private.has_org_permission(organization_id, 'team.roles.manage'));

-- document_sequences: no policies (definer function only)

-- Seed organization settings automatically when an organization is created.
create or replace function private.seed_organization_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.organization_settings (organization_id) values (new.id)
  on conflict (organization_id) do nothing;
  return new;
end;
$$;

create trigger organizations_seed_settings after insert on public.organizations
  for each row execute function private.seed_organization_settings();
-- ============================================================
-- Agency OS · Phase 3 · 0002 permissions catalog + role defaults
-- Source of truth: SECURITY.md section 4.
-- ============================================================

insert into public.permissions (key, module, action, label, sort_order) values
  ('dashboard.view', 'overview', 'view', 'View dashboard', 10),
  ('analytics.view', 'overview', 'view', 'View business analytics', 20),
  ('leads.view', 'leads', 'view', 'View leads', 30),
  ('leads.create', 'leads', 'create', 'Create leads', 31),
  ('leads.edit', 'leads', 'edit', 'Edit leads', 32),
  ('leads.delete', 'leads', 'delete', 'Archive leads', 33),
  ('leads.convert', 'leads', 'convert', 'Convert leads to clients', 34),
  ('followups.view', 'followups', 'view', 'View follow-ups', 40),
  ('followups.manage', 'followups', 'manage', 'Manage follow-ups', 41),
  ('meetings.view', 'meetings', 'view', 'View meetings', 50),
  ('meetings.manage', 'meetings', 'manage', 'Manage meetings', 51),
  ('pipeline.view', 'pipeline', 'view', 'View sales pipeline', 60),
  ('pipeline.manage', 'pipeline', 'manage', 'Manage sales pipeline', 61),
  ('pipeline.stages.manage', 'pipeline', 'manage', 'Manage pipeline stages', 62),
  ('proposals.view', 'proposals', 'view', 'View proposals', 70),
  ('proposals.manage', 'proposals', 'manage', 'Manage proposals', 71),
  ('clients.view', 'clients', 'view', 'View clients', 80),
  ('clients.create', 'clients', 'create', 'Create clients', 81),
  ('clients.edit', 'clients', 'edit', 'Edit clients', 82),
  ('clients.delete', 'clients', 'delete', 'Archive clients', 83),
  ('feedback.view', 'feedback', 'view', 'View client feedback', 90),
  ('feedback.manage', 'feedback', 'manage', 'Manage client feedback', 91),
  ('agreements.view', 'agreements', 'view', 'View agreements', 100),
  ('agreements.manage', 'agreements', 'manage', 'Manage agreements', 101),
  ('messages.view', 'messages', 'view', 'View client messages', 110),
  ('messages.manage', 'messages', 'manage', 'Manage client messages', 111),
  ('projects.view', 'projects', 'view', 'View projects', 120),
  ('projects.manage', 'projects', 'manage', 'Manage projects', 121),
  ('projects.delete', 'projects', 'delete', 'Archive projects', 122),
  ('tasks.view', 'tasks', 'view', 'View tasks', 130),
  ('tasks.manage', 'tasks', 'manage', 'Manage tasks', 131),
  ('calendar.view', 'calendar', 'view', 'View calendar', 140),
  ('calendar.manage', 'calendar', 'manage', 'Manage calendar', 141),
  ('documents.view', 'documents', 'view', 'View documents', 150),
  ('documents.manage', 'documents', 'manage', 'Manage documents', 151),
  ('documents.delete', 'documents', 'delete', 'Archive documents', 152),
  ('deliverables.manage', 'deliverables', 'manage', 'Manage deliverables', 160),
  ('approvals.manage', 'approvals', 'manage', 'Manage approvals', 161),
  ('services.view', 'services', 'view', 'View services', 170),
  ('services.manage', 'services', 'manage', 'Manage services and packages', 171),
  ('subscriptions.view', 'subscriptions', 'view', 'View subscriptions', 172),
  ('subscriptions.manage', 'subscriptions', 'manage', 'Manage subscriptions', 173),
  ('seo.view', 'marketing', 'view', 'View SEO', 180),
  ('seo.manage', 'marketing', 'manage', 'Manage SEO', 181),
  ('social.view', 'marketing', 'view', 'View social media', 182),
  ('social.manage', 'marketing', 'manage', 'Manage social media', 183),
  ('ads.view', 'marketing', 'view', 'View advertising', 184),
  ('ads.manage', 'marketing', 'manage', 'Manage advertising', 185),
  ('content.view', 'marketing', 'view', 'View content calendar', 186),
  ('content.manage', 'marketing', 'manage', 'Manage content calendar', 187),
  ('performance.view', 'marketing', 'view', 'View campaign performance', 188),
  ('finance.view', 'finance', 'view', 'View finance', 190),
  ('invoices.view', 'finance', 'view', 'View invoices', 191),
  ('invoices.manage', 'finance', 'manage', 'Manage invoices', 192),
  ('payments.view', 'finance', 'view', 'View payments', 193),
  ('payments.manage', 'finance', 'manage', 'Record payments', 194),
  ('expenses.view', 'finance', 'view', 'View expenses', 195),
  ('expenses.create', 'finance', 'create', 'Create expenses', 196),
  ('expenses.approve', 'finance', 'approve', 'Approve expenses', 197),
  ('transactions.view', 'finance', 'view', 'View transactions', 198),
  ('finance.reports.view', 'finance', 'view', 'View finance reports', 199),
  ('finance.settings.manage', 'finance', 'manage', 'Manage finance settings', 200),
  ('team.view', 'team', 'view', 'View team', 210),
  ('team.workload.view', 'team', 'view', 'View team workload', 211),
  ('team.performance.view', 'team', 'view', 'View team performance', 212),
  ('team.manage', 'team', 'manage', 'Manage team', 213),
  ('team.roles.manage', 'team', 'manage', 'Manage roles and permissions', 214),
  ('system.activity.view', 'system', 'view', 'View audit logs', 220),
  ('system.settings.manage', 'system', 'manage', 'Manage organization settings', 221),
  ('system.permissions.manage', 'system', 'manage', 'Manage permission defaults', 222),
  ('system.integrations.manage', 'system', 'manage', 'Manage integrations', 223),
  ('targets.manage', 'system', 'manage', 'Manage revenue targets', 224)
on conflict (key) do update
set module = excluded.module,
    action = excluded.action,
    label = excluded.label,
    sort_order = excluded.sort_order;

-- Admin: every permission.
insert into public.role_permissions (role, permission_key)
select 'admin', key from public.permissions
on conflict do nothing;

-- Manager
insert into public.role_permissions (role, permission_key)
select 'manager', key from public.permissions where key in (
  'dashboard.view','analytics.view',
  'leads.view','leads.create','leads.edit','leads.delete','leads.convert',
  'followups.view','followups.manage','meetings.view','meetings.manage',
  'pipeline.view','pipeline.manage','pipeline.stages.manage',
  'proposals.view','proposals.manage',
  'clients.view','clients.create','clients.edit','clients.delete',
  'feedback.view','feedback.manage','agreements.view','agreements.manage',
  'messages.view','messages.manage',
  'projects.view','projects.manage','projects.delete',
  'tasks.view','tasks.manage','calendar.view','calendar.manage',
  'documents.view','documents.manage','documents.delete',
  'deliverables.manage','approvals.manage',
  'services.view','services.manage','subscriptions.view','subscriptions.manage',
  'seo.view','seo.manage','social.view','social.manage','ads.view','ads.manage',
  'content.view','content.manage','performance.view',
  'finance.view','invoices.view','payments.view','expenses.view','expenses.create',
  'expenses.approve','finance.reports.view',
  'team.view','team.workload.view','team.performance.view','team.manage',
  'system.activity.view','targets.manage'
) on conflict do nothing;

-- Sales
insert into public.role_permissions (role, permission_key)
select 'sales', key from public.permissions where key in (
  'dashboard.view',
  'leads.view','leads.create','leads.edit','leads.convert',
  'followups.view','followups.manage','meetings.view','meetings.manage',
  'pipeline.view','pipeline.manage','proposals.view','proposals.manage',
  'clients.view','clients.create','clients.edit',
  'feedback.view','agreements.view','agreements.manage',
  'messages.view','messages.manage',
  'projects.view','tasks.view','calendar.view','calendar.manage',
  'documents.view','documents.manage',
  'services.view','subscriptions.view','subscriptions.manage',
  'expenses.create'
) on conflict do nothing;

-- Developer
insert into public.role_permissions (role, permission_key)
select 'developer', key from public.permissions where key in (
  'dashboard.view','meetings.view','clients.view','messages.view',
  'projects.view','tasks.view','tasks.manage','calendar.view',
  'documents.view','documents.manage','deliverables.manage','approvals.manage',
  'services.view','expenses.create'
) on conflict do nothing;

-- Designer
insert into public.role_permissions (role, permission_key)
select 'designer', key from public.permissions where key in (
  'dashboard.view','meetings.view','clients.view','messages.view',
  'projects.view','tasks.view','tasks.manage','calendar.view',
  'documents.view','documents.manage','deliverables.manage','approvals.manage',
  'services.view','social.view','social.manage','content.view','content.manage',
  'expenses.create'
) on conflict do nothing;

-- Marketing
insert into public.role_permissions (role, permission_key)
select 'marketing', key from public.permissions where key in (
  'dashboard.view','meetings.view','clients.view','feedback.view','messages.view',
  'projects.view','tasks.view','tasks.manage','calendar.view','calendar.manage',
  'documents.view','documents.manage','deliverables.manage','approvals.manage',
  'services.view','seo.view','seo.manage','social.view','social.manage',
  'ads.view','ads.manage','content.view','content.manage','performance.view',
  'expenses.create'
) on conflict do nothing;

-- Accountant
insert into public.role_permissions (role, permission_key)
select 'accountant', key from public.permissions where key in (
  'dashboard.view','analytics.view','proposals.view','clients.view',
  'agreements.view','calendar.view','documents.view','documents.manage',
  'services.view','subscriptions.view','ads.view','performance.view',
  'finance.view','invoices.view','invoices.manage','payments.view','payments.manage',
  'expenses.view','expenses.create','expenses.approve','transactions.view',
  'finance.reports.view','finance.settings.manage'
) on conflict do nothing;
-- ============================================================
-- Agency OS · Phase 3 · 0003 sales
-- lead_sources, leads, lead_activities, proposals, meetings.
-- ============================================================

create table public.lead_sources (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  name text not null check (length(btrim(name)) between 1 and 80),
  channel text not null default 'other' check (channel in ('referral', 'website', 'social', 'ads', 'cold_outreach', 'event', 'other')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name),
  unique (organization_id, id)
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  lead_number text,
  first_name text not null check (length(btrim(first_name)) between 1 and 120),
  last_name text,
  company_name text,
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text,
  source_id uuid,
  source text not null default 'other' check (source in ('referral', 'website', 'social', 'ads', 'cold_outreach', 'event', 'other')),
  status text not null default 'new' check (status in ('new', 'contacted', 'qualified', 'proposal', 'negotiation', 'won', 'lost', 'converted')),
  rating text not null default 'warm' check (rating in ('hot', 'warm', 'cold')),
  estimated_value numeric(14,2) not null default 0 check (estimated_value >= 0),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  owner_member_id uuid,
  notes text,
  lost_reason text,
  converted_at timestamptz,
  converted_by uuid,
  converted_client_id uuid,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, lead_number),
  constraint leads_source_fk foreign key (organization_id, source_id)
    references public.lead_sources(organization_id, id),
  constraint leads_owner_fk foreign key (organization_id, owner_member_id)
    references public.organization_members(organization_id, id),
  constraint leads_creator_fk foreign key (organization_id, created_by)
    references public.organization_members(organization_id, id),
  constraint leads_converted_by_fk foreign key (organization_id, converted_by)
    references public.organization_members(organization_id, id),
  constraint leads_lost_reason_check check (status <> 'lost' or lost_reason is not null or archived_at is not null),
  constraint leads_converted_consistency check (
    (status = 'converted') = (converted_at is not null)
    and (converted_client_id is null or converted_at is not null)
  )
);

create index leads_org_status_owner_idx on public.leads (organization_id, status, owner_member_id);
create index leads_org_archived_idx on public.leads (organization_id) where archived_at is null;
create index leads_org_email_idx on public.leads (organization_id, lower(email));

create table public.lead_activities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  lead_id uuid not null,
  type text not null check (type in ('note', 'call', 'email', 'meeting', 'status_change', 'assignment', 'conversion', 'system')),
  summary text not null check (length(btrim(summary)) between 1 and 500),
  details text,
  occurred_at timestamptz not null default now(),
  created_by uuid,
  created_at timestamptz not null default now(),
  constraint lead_activities_lead_fk foreign key (organization_id, lead_id)
    references public.leads(organization_id, id) on delete cascade,
  constraint lead_activities_creator_fk foreign key (organization_id, created_by)
    references public.organization_members(organization_id, id),
  unique (organization_id, id)
);

create index lead_activities_lead_idx on public.lead_activities (lead_id, occurred_at desc);
create index lead_activities_org_idx on public.lead_activities (organization_id, created_at desc);

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  proposal_number text,
  title text not null check (length(btrim(title)) between 1 and 200),
  lead_id uuid,
  client_id uuid,
  status text not null default 'draft' check (status in ('draft', 'sent', 'accepted', 'rejected', 'cancelled')),
  issue_date date not null default current_date,
  valid_until date,
  sent_at timestamptz,
  accepted_at timestamptz,
  rejected_at timestamptz,
  cancelled_at timestamptz,
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  discount_amount numeric(14,2) not null default 0 check (discount_amount >= 0 and discount_amount <= subtotal),
  tax_rate numeric(6,3) not null default 0 check (tax_rate between 0 and 100),
  tax_amount numeric(14,2) not null default 0 check (tax_amount >= 0),
  total numeric(14,2) not null default 0 check (total >= 0),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  notes text,
  terms text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, proposal_number),
  constraint proposals_lead_fk foreign key (organization_id, lead_id)
    references public.leads(organization_id, id),
  constraint proposals_creator_fk foreign key (organization_id, created_by)
    references public.organization_members(organization_id, id),
  constraint proposals_dates_check check (valid_until is null or valid_until >= issue_date),
  constraint proposals_target_check check (lead_id is not null or client_id is not null)
);

create index proposals_org_status_idx on public.proposals (organization_id, status);
create index proposals_lead_idx on public.proposals (lead_id);

create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  title text not null check (length(btrim(title)) between 1 and 200),
  description text,
  location text,
  meeting_url text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
  outcome text,
  lead_id uuid,
  client_id uuid,
  project_id uuid,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  constraint meetings_time_check check (ends_at > starts_at),
  constraint meetings_lead_fk foreign key (organization_id, lead_id)
    references public.leads(organization_id, id),
  constraint meetings_creator_fk foreign key (organization_id, created_by)
    references public.organization_members(organization_id, id)
);

create index meetings_org_start_idx on public.meetings (organization_id, starts_at);
create index meetings_lead_idx on public.meetings (lead_id);

-- ---------- triggers ----------
create or replace function private.prepare_lead_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.created_by := coalesce(new.created_by, private.current_member_id(new.organization_id));
  new.owner_member_id := coalesce(new.owner_member_id, new.created_by);
  new.lead_number := coalesce(new.lead_number, private.next_document_number(new.organization_id, 'lead'));
  return new;
end;
$$;

create or replace function private.assign_document_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_col text;
  v_type text;
begin
  v_col := tg_argv[0];
  v_type := tg_argv[1];
  if (to_jsonb(new) ->> v_col) is null then
    new := jsonb_populate_record(new, jsonb_build_object(v_col, private.next_document_number(new.organization_id, v_type)));
  end if;
  return new;
end;
$$;

create or replace function private.guard_lead_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'converted' and new.status <> 'converted' then
    raise exception 'LEAD_CONVERSION_FINAL' using errcode = 'P0001';
  end if;
  if new.status = 'converted' and old.status is distinct from 'converted' then
    if new.converted_at is null or new.converted_by is null or new.converted_client_id is null then
      raise exception 'LEAD_CONVERSION_RESTRICTED' using errcode = 'P0001';
    end if;
  end if;
  if (new.converted_at is distinct from old.converted_at
      or new.converted_by is distinct from old.converted_by
      or new.converted_client_id is distinct from old.converted_client_id)
     and not (new.status = 'converted' and old.status is distinct from 'converted'
              and new.converted_at is not null and new.converted_by is not null and new.converted_client_id is not null) then
    raise exception 'LEAD_CONVERSION_RESTRICTED' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace function private.log_lead_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid := private.current_member_id(new.organization_id);
begin
  if new.status is distinct from old.status then
    insert into public.lead_activities (organization_id, lead_id, type, summary, created_by)
    values (new.organization_id, new.id, 'status_change', 'Status changed from ' || old.status || ' to ' || new.status, v_member);
  end if;
  if new.owner_member_id is distinct from old.owner_member_id then
    insert into public.lead_activities (organization_id, lead_id, type, summary, created_by)
    values (new.organization_id, new.id, 'assignment', 'Lead owner changed', v_member);
  end if;
  return new;
end;
$$;

create trigger leads_prepare_insert before insert on public.leads
  for each row execute function private.prepare_lead_insert();
create trigger leads_guard_update before update on public.leads
  for each row execute function private.guard_lead_update();
create trigger leads_set_updated_at before update on public.leads
  for each row execute function private.set_updated_at();
create trigger leads_prevent_org_change before update on public.leads
  for each row execute function private.prevent_org_change();
create trigger leads_log_status_change after update on public.leads
  for each row execute function private.log_lead_status_change();

create trigger lead_sources_set_updated_at before update on public.lead_sources
  for each row execute function private.set_updated_at();

create trigger proposals_assign_number before insert on public.proposals
  for each row execute function private.assign_document_number('proposal_number', 'proposal');
create trigger proposals_set_updated_at before update on public.proposals
  for each row execute function private.set_updated_at();
create trigger proposals_prevent_org_change before update on public.proposals
  for each row execute function private.prevent_org_change();

create trigger meetings_set_updated_at before update on public.meetings
  for each row execute function private.set_updated_at();
create trigger meetings_prevent_org_change before update on public.meetings
  for each row execute function private.prevent_org_change();

-- ---------- RLS ----------
alter table public.lead_sources enable row level security;
alter table public.lead_sources force row level security;
alter table public.leads enable row level security;
alter table public.leads force row level security;
alter table public.lead_activities enable row level security;
alter table public.lead_activities force row level security;
alter table public.proposals enable row level security;
alter table public.proposals force row level security;
alter table public.meetings enable row level security;
alter table public.meetings force row level security;

create policy lead_sources_select on public.lead_sources
  for select to authenticated using (private.has_org_permission(organization_id, 'leads.view'));
create policy lead_sources_insert on public.lead_sources
  for insert to authenticated with check (private.has_org_permission(organization_id, 'leads.edit'));
create policy lead_sources_update on public.lead_sources
  for update to authenticated
  using (private.has_org_permission(organization_id, 'leads.edit'))
  with check (private.has_org_permission(organization_id, 'leads.edit'));

create policy leads_select on public.leads
  for select to authenticated using (private.has_org_permission(organization_id, 'leads.view'));
create policy leads_insert on public.leads
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'leads.create')
    and created_by = private.current_member_id(organization_id)
  );
create policy leads_update on public.leads
  for update to authenticated
  using (private.has_org_permission(organization_id, 'leads.edit'))
  with check (private.has_org_permission(organization_id, 'leads.edit'));

create policy lead_activities_select on public.lead_activities
  for select to authenticated using (private.has_org_permission(organization_id, 'leads.view'));
create policy lead_activities_insert on public.lead_activities
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'leads.edit')
    and created_by = private.current_member_id(organization_id)
  );

create policy proposals_select on public.proposals
  for select to authenticated using (private.has_org_permission(organization_id, 'proposals.view'));
create policy proposals_insert on public.proposals
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'proposals.manage')
    and created_by = private.current_member_id(organization_id)
  );
create policy proposals_update on public.proposals
  for update to authenticated
  using (private.has_org_permission(organization_id, 'proposals.manage'))
  with check (private.has_org_permission(organization_id, 'proposals.manage'));

create policy meetings_select on public.meetings
  for select to authenticated using (private.has_org_permission(organization_id, 'meetings.view'));
create policy meetings_insert on public.meetings
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'meetings.manage')
    and created_by = private.current_member_id(organization_id)
  );
create policy meetings_update on public.meetings
  for update to authenticated
  using (private.has_org_permission(organization_id, 'meetings.manage'))
  with check (private.has_org_permission(organization_id, 'meetings.manage'));
-- ============================================================
-- Agency OS · Phase 3 · 0004 clients
-- clients, client_contacts, client_users, client_agreements,
-- client_feedback and the client-side RLS helpers.
-- ============================================================

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  client_number text,
  name text not null check (length(btrim(name)) between 1 and 160),
  industry text,
  website text,
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text,
  address text,
  status text not null default 'active' check (status in ('active', 'inactive')),
  account_manager_member_id uuid,
  source_lead_id uuid,
  converted_at timestamptz,
  converted_by uuid,
  onboarding_date date,
  tags text[] not null default '{}',
  internal_notes text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, client_number),
  unique (organization_id, source_lead_id),
  constraint clients_account_manager_fk foreign key (organization_id, account_manager_member_id)
    references public.organization_members(organization_id, id),
  constraint clients_source_lead_fk foreign key (organization_id, source_lead_id)
    references public.leads(organization_id, id),
  constraint clients_converted_by_fk foreign key (organization_id, converted_by)
    references public.organization_members(organization_id, id),
  constraint clients_creator_fk foreign key (organization_id, created_by)
    references public.organization_members(organization_id, id)
);

create index clients_org_status_idx on public.clients (organization_id, status);
create index clients_org_name_idx on public.clients (organization_id, lower(name));
create index clients_org_manager_idx on public.clients (organization_id, account_manager_member_id);

create table public.client_contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  client_id uuid not null,
  first_name text not null check (length(btrim(first_name)) between 1 and 120),
  last_name text,
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text,
  job_title text,
  is_primary boolean not null default false,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, client_id, id),
  constraint client_contacts_client_fk foreign key (organization_id, client_id)
    references public.clients(organization_id, id) on delete cascade,
  constraint client_contacts_creator_fk foreign key (organization_id, created_by)
    references public.organization_members(organization_id, id)
);

create index client_contacts_client_idx on public.client_contacts (client_id);

create table public.client_users (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  client_id uuid not null,
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  contact_id uuid,
  status text not null default 'invited' check (status in ('invited', 'active', 'suspended')),
  invited_by uuid,
  invited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  constraint client_users_client_fk foreign key (organization_id, client_id)
    references public.clients(organization_id, id) on delete cascade,
  constraint client_users_contact_fk foreign key (organization_id, client_id, contact_id)
    references public.client_contacts(organization_id, client_id, id),
  constraint client_users_inviter_fk foreign key (organization_id, invited_by)
    references public.organization_members(organization_id, id)
);

create index client_users_client_idx on public.client_users (client_id);
create index client_users_org_idx on public.client_users (organization_id);

create table public.client_agreements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  client_id uuid not null,
  agreement_number text,
  title text not null check (length(btrim(title)) between 1 and 200),
  status text not null default 'draft' check (status in ('draft', 'active', 'expired', 'terminated')),
  value numeric(14,2) not null default 0 check (value >= 0),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  starts_on date,
  ends_on date,
  signed_at timestamptz,
  document_id uuid,
  notes text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, agreement_number),
  constraint client_agreements_client_fk foreign key (organization_id, client_id)
    references public.clients(organization_id, id),
  constraint client_agreements_creator_fk foreign key (organization_id, created_by)
    references public.organization_members(organization_id, id),
  constraint client_agreements_dates_check check (ends_on is null or starts_on is null or ends_on >= starts_on)
);

create index client_agreements_org_status_idx on public.client_agreements (organization_id, status);
create index client_agreements_client_idx on public.client_agreements (client_id);

create table public.client_feedback (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  client_id uuid not null,
  project_id uuid,
  rating integer not null check (rating between 1 and 5),
  category text not null default 'general' check (category in ('general', 'project', 'service', 'support', 'billing')),
  content text not null check (length(btrim(content)) between 1 and 4000),
  visibility text not null default 'internal' check (visibility in ('internal', 'client')),
  submitted_by_member_id uuid,
  submitted_by_client_user_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  constraint client_feedback_client_fk foreign key (organization_id, client_id)
    references public.clients(organization_id, id) on delete cascade,
  constraint client_feedback_author_check check (num_nonnulls(submitted_by_member_id, submitted_by_client_user_id) = 1),
  constraint client_feedback_member_fk foreign key (organization_id, submitted_by_member_id)
    references public.organization_members(organization_id, id),
  constraint client_feedback_client_user_fk foreign key (organization_id, submitted_by_client_user_id)
    references public.client_users(organization_id, id)
);

create index client_feedback_client_idx on public.client_feedback (client_id, created_at desc);
create index client_feedback_org_idx on public.client_feedback (organization_id, visibility);

-- ---------- wire clients back into sales tables ----------
alter table public.leads
  add constraint leads_converted_client_fk foreign key (organization_id, converted_client_id)
  references public.clients(organization_id, id);
create unique index leads_converted_client_uidx on public.leads (converted_client_id)
  where converted_client_id is not null;

alter table public.proposals
  add constraint proposals_client_fk foreign key (organization_id, client_id)
  references public.clients(organization_id, id);
create index proposals_client_idx on public.proposals (client_id);

alter table public.meetings
  add constraint meetings_client_fk foreign key (organization_id, client_id)
  references public.clients(organization_id, id);
create index meetings_client_idx on public.meetings (client_id);

-- ---------- portal helpers ----------
create or replace function private.current_client_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select cu.client_id from public.client_users cu
  where cu.user_id = auth.uid() and cu.status = 'active';
$$;

create or replace function private.current_client_user_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select cu.id from public.client_users cu
  where cu.user_id = auth.uid() and cu.status = 'active';
$$;

create or replace function private.is_client_user(p_client uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.client_users cu
    where cu.user_id = auth.uid() and cu.client_id = p_client and cu.status = 'active'
  );
$$;

-- ---------- triggers ----------
create trigger clients_assign_number before insert on public.clients
  for each row execute function private.assign_document_number('client_number', 'client');
create trigger clients_set_updated_at before update on public.clients
  for each row execute function private.set_updated_at();
create trigger clients_prevent_org_change before update on public.clients
  for each row execute function private.prevent_org_change();

create trigger client_contacts_set_updated_at before update on public.client_contacts
  for each row execute function private.set_updated_at();
create trigger client_contacts_prevent_org_change before update on public.client_contacts
  for each row execute function private.prevent_org_change();

create trigger client_users_set_updated_at before update on public.client_users
  for each row execute function private.set_updated_at();
create trigger client_users_prevent_org_change before update on public.client_users
  for each row execute function private.prevent_org_change();

create trigger client_agreements_assign_number before insert on public.client_agreements
  for each row execute function private.assign_document_number('agreement_number', 'agreement');
create trigger client_agreements_set_updated_at before update on public.client_agreements
  for each row execute function private.set_updated_at();
create trigger client_agreements_prevent_org_change before update on public.client_agreements
  for each row execute function private.prevent_org_change();

create trigger client_feedback_set_updated_at before update on public.client_feedback
  for each row execute function private.set_updated_at();

-- Portal users cannot forge internal feedback: force portal submissions to client visibility.
create or replace function private.normalize_client_feedback()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null
     and not private.is_org_member(new.organization_id)
     and new.submitted_by_client_user_id is not null then
    new.visibility := 'client';
    new.submitted_by_member_id := null;
    if not private.is_client_user(new.client_id) then
      raise exception 'PERMISSION_DENIED' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger client_feedback_normalize before insert on public.client_feedback
  for each row execute function private.normalize_client_feedback();

-- ---------- RLS ----------
alter table public.clients enable row level security;
alter table public.clients force row level security;
alter table public.client_contacts enable row level security;
alter table public.client_contacts force row level security;
alter table public.client_users enable row level security;
alter table public.client_users force row level security;
alter table public.client_agreements enable row level security;
alter table public.client_agreements force row level security;
alter table public.client_feedback enable row level security;
alter table public.client_feedback force row level security;

create policy clients_select on public.clients
  for select to authenticated using (private.has_org_permission(organization_id, 'clients.view'));
create policy clients_insert on public.clients
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'clients.create')
    and created_by = private.current_member_id(organization_id)
  );
create policy clients_update on public.clients
  for update to authenticated
  using (private.has_org_permission(organization_id, 'clients.edit'))
  with check (private.has_org_permission(organization_id, 'clients.edit'));

create policy client_contacts_select on public.client_contacts
  for select to authenticated
  using (
    private.has_org_permission(organization_id, 'clients.view')
    or client_id in (select private.current_client_ids())
  );
create policy client_contacts_insert on public.client_contacts
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'clients.edit')
    and created_by = private.current_member_id(organization_id)
  );
create policy client_contacts_update on public.client_contacts
  for update to authenticated
  using (private.has_org_permission(organization_id, 'clients.edit'))
  with check (private.has_org_permission(organization_id, 'clients.edit'));

create policy client_users_select_own on public.client_users
  for select to authenticated using (user_id = auth.uid());
create policy client_users_select_internal on public.client_users
  for select to authenticated using (private.has_org_permission(organization_id, 'clients.view'));
create policy client_users_insert on public.client_users
  for insert to authenticated with check (private.has_org_permission(organization_id, 'clients.edit'));
create policy client_users_update on public.client_users
  for update to authenticated
  using (private.has_org_permission(organization_id, 'clients.edit'))
  with check (private.has_org_permission(organization_id, 'clients.edit'));
create policy client_users_delete on public.client_users
  for delete to authenticated using (private.has_org_permission(organization_id, 'clients.edit'));

create policy client_agreements_select on public.client_agreements
  for select to authenticated
  using (
    private.has_org_permission(organization_id, 'agreements.view')
    or client_id in (select private.current_client_ids())
  );
create policy client_agreements_insert on public.client_agreements
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'agreements.manage')
    and created_by = private.current_member_id(organization_id)
  );
create policy client_agreements_update on public.client_agreements
  for update to authenticated
  using (private.has_org_permission(organization_id, 'agreements.manage'))
  with check (private.has_org_permission(organization_id, 'agreements.manage'));

create policy client_feedback_select on public.client_feedback
  for select to authenticated
  using (
    private.has_org_permission(organization_id, 'feedback.view')
    or (visibility = 'client' and client_id in (select private.current_client_ids()))
  );
create policy client_feedback_insert_internal on public.client_feedback
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'feedback.manage')
    and submitted_by_member_id = private.current_member_id(organization_id)
  );
create policy client_feedback_insert_portal on public.client_feedback
  for insert to authenticated
  with check (
    client_id in (select private.current_client_ids())
    and submitted_by_client_user_id in (select private.current_client_user_ids())
    and visibility = 'client'
  );
create policy client_feedback_update on public.client_feedback
  for update to authenticated
  using (private.has_org_permission(organization_id, 'feedback.manage'))
  with check (private.has_org_permission(organization_id, 'feedback.manage'));
-- ============================================================
-- Agency OS · Phase 3 · 0005 operations
-- projects, project_members, milestones, tasks, task_comments, documents.
-- ============================================================

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  project_number text,
  name text not null check (length(btrim(name)) between 1 and 200),
  client_id uuid not null,
  description text,
  status text not null default 'planning' check (status in ('planning', 'active', 'on_hold', 'review', 'completed', 'cancelled')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  start_date date,
  due_date date,
  completed_at timestamptz,
  budget numeric(14,2) not null default 0 check (budget >= 0),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  progress integer not null default 0 check (progress between 0 and 100),
  manager_member_id uuid,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, project_number),
  constraint projects_client_fk foreign key (organization_id, client_id)
    references public.clients(organization_id, id),
  constraint projects_manager_fk foreign key (organization_id, manager_member_id)
    references public.organization_members(organization_id, id),
  constraint projects_creator_fk foreign key (organization_id, created_by)
    references public.organization_members(organization_id, id),
  constraint projects_dates_check check (due_date is null or start_date is null or due_date >= start_date),
  constraint projects_completed_check check (status <> 'completed' or completed_at is not null)
);

create index projects_org_client_status_idx on public.projects (organization_id, client_id, status);
create index projects_org_manager_idx on public.projects (organization_id, manager_member_id);

create table public.project_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  project_id uuid not null,
  member_id uuid not null,
  project_role text not null default 'member' check (project_role in ('lead', 'member', 'reviewer')),
  created_at timestamptz not null default now(),
  unique (project_id, member_id),
  unique (organization_id, project_id, member_id),
  constraint project_members_project_fk foreign key (organization_id, project_id)
    references public.projects(organization_id, id) on delete cascade,
  constraint project_members_member_fk foreign key (organization_id, member_id)
    references public.organization_members(organization_id, id) on delete cascade
);

create index project_members_member_idx on public.project_members (member_id);

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  project_id uuid not null,
  title text not null check (length(btrim(title)) between 1 and 200),
  description text,
  due_date date,
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed', 'missed')),
  completed_at timestamptz,
  position integer not null default 0,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, project_id, id),
  constraint milestones_project_fk foreign key (organization_id, project_id)
    references public.projects(organization_id, id) on delete cascade,
  constraint milestones_creator_fk foreign key (organization_id, created_by)
    references public.organization_members(organization_id, id),
  constraint milestones_completed_check check (status <> 'completed' or completed_at is not null)
);

create index milestones_project_idx on public.milestones (project_id, position);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  project_id uuid,
  milestone_id uuid,
  client_id uuid,
  title text not null check (length(btrim(title)) between 1 and 240),
  description text,
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'in_review', 'done', 'cancelled')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  start_date date,
  due_date date,
  estimated_hours numeric(6,2) not null default 0 check (estimated_hours >= 0),
  logged_hours numeric(6,2) not null default 0 check (logged_hours >= 0),
  assignee_member_id uuid,
  completed_at timestamptz,
  position integer not null default 0,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (organization_id, id),
  constraint tasks_project_fk foreign key (organization_id, project_id)
    references public.projects(organization_id, id),
  constraint tasks_milestone_fk foreign key (organization_id, milestone_id)
    references public.milestones(organization_id, id),
  constraint tasks_client_fk foreign key (organization_id, client_id)
    references public.clients(organization_id, id),
  constraint tasks_assignee_fk foreign key (organization_id, assignee_member_id)
    references public.organization_members(organization_id, id),
  constraint tasks_creator_fk foreign key (organization_id, created_by)
    references public.organization_members(organization_id, id),
  constraint tasks_dates_check check (due_date is null or start_date is null or due_date >= start_date),
  constraint tasks_completed_check check (status <> 'done' or completed_at is not null)
);

create index tasks_org_status_assignee_due_idx on public.tasks (organization_id, status, assignee_member_id, due_date);
create index tasks_project_idx on public.tasks (project_id, status);
create index tasks_milestone_idx on public.tasks (milestone_id);
create index tasks_org_assignee_idx on public.tasks (organization_id, assignee_member_id) where archived_at is null;

create table public.task_comments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  task_id uuid not null,
  author_member_id uuid not null,
  body text not null check (length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (organization_id, id),
  constraint task_comments_task_fk foreign key (organization_id, task_id)
    references public.tasks(organization_id, id) on delete cascade,
  constraint task_comments_author_fk foreign key (organization_id, author_member_id)
    references public.organization_members(organization_id, id)
);

create index task_comments_task_idx on public.task_comments (task_id, created_at);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  client_id uuid,
  project_id uuid,
  name text not null check (length(btrim(name)) between 1 and 240),
  description text,
  storage_bucket text not null default 'documents' check (storage_bucket in ('documents', 'proposals', 'agreements', 'invoices', 'deliverables')),
  storage_path text not null check (storage_path !~ '(^/|\.\.)'),
  mime_type text,
  size_bytes bigint check (size_bytes is null or (size_bytes >= 0 and size_bytes <= 26214400)),
  category text not null default 'other' check (category in ('contract', 'proposal', 'invoice', 'brief', 'deliverable', 'asset', 'other')),
  visibility text not null default 'internal' check (visibility in ('internal', 'client')),
  current_version integer not null default 1 check (current_version >= 1),
  uploaded_by_member uuid,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (organization_id, id),
  unique (storage_bucket, storage_path),
  constraint documents_client_fk foreign key (organization_id, client_id)
    references public.clients(organization_id, id),
  constraint documents_project_fk foreign key (organization_id, project_id)
    references public.projects(organization_id, id),
  constraint documents_uploader_fk foreign key (organization_id, uploaded_by_member)
    references public.organization_members(organization_id, id),
  constraint documents_creator_fk foreign key (organization_id, created_by)
    references public.organization_members(organization_id, id),
  constraint documents_client_visibility_check check (visibility <> 'client' or client_id is not null)
);

create index documents_org_client_project_idx on public.documents (organization_id, client_id, project_id);
create index documents_org_visibility_idx on public.documents (organization_id, visibility);

-- ---------- back references ----------
alter table public.client_agreements
  add constraint client_agreements_document_fk foreign key (organization_id, document_id)
  references public.documents(organization_id, id);

alter table public.client_feedback
  add constraint client_feedback_project_fk foreign key (organization_id, project_id)
  references public.projects(organization_id, id);

alter table public.meetings
  add constraint meetings_project_fk foreign key (organization_id, project_id)
  references public.projects(organization_id, id);
create index meetings_project_idx on public.meetings (project_id);

-- ---------- helpers ----------
create or replace function private.is_project_member(p_project uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.project_members pm
    join public.organization_members m
      on m.id = pm.member_id and m.organization_id = pm.organization_id
    where pm.project_id = p_project and m.user_id = auth.uid() and m.status = 'active'
  );
$$;

-- ---------- triggers ----------
create or replace function private.prepare_project_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.created_by := coalesce(new.created_by, private.current_member_id(new.organization_id));
  new.manager_member_id := coalesce(new.manager_member_id, new.created_by);
  new.project_number := coalesce(new.project_number, private.next_document_number(new.organization_id, 'project'));
  if new.status = 'completed' then
    new.completed_at := coalesce(new.completed_at, now());
  end if;
  return new;
end;
$$;

create or replace function private.prepare_project_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'completed' and old.status is distinct from 'completed' then
    new.completed_at := coalesce(new.completed_at, now());
    new.progress := 100;
  elsif new.status <> 'completed' then
    new.completed_at := null;
  end if;
  return new;
end;
$$;

create or replace function private.prepare_task_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project uuid;
  v_org uuid;
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(new.created_by, private.current_member_id(new.organization_id));
  end if;
  if new.milestone_id is not null then
    select m.project_id, m.organization_id into v_project, v_org
    from public.milestones m where m.id = new.milestone_id;
    if v_org is distinct from new.organization_id then
      raise exception 'MILESTONE_ORG_MISMATCH' using errcode = '23514';
    end if;
    if new.project_id is null then
      new.project_id := v_project;
    elsif new.project_id <> v_project then
      raise exception 'MILESTONE_PROJECT_MISMATCH' using errcode = '23514';
    end if;
  end if;
  if new.status = 'done' and (tg_op = 'INSERT' or old.status is distinct from 'done') then
    new.completed_at := coalesce(new.completed_at, now());
  elsif new.status <> 'done' then
    new.completed_at := null;
  end if;
  return new;
end;
$$;

create or replace function private.prepare_document_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.created_by := coalesce(new.created_by, private.current_member_id(new.organization_id));
  new.uploaded_by_member := coalesce(new.uploaded_by_member, new.created_by);
  return new;
end;
$$;

create trigger projects_prepare_insert before insert on public.projects
  for each row execute function private.prepare_project_insert();
create trigger projects_prepare_update before update on public.projects
  for each row execute function private.prepare_project_update();
create trigger projects_set_updated_at before update on public.projects
  for each row execute function private.set_updated_at();
create trigger projects_prevent_org_change before update on public.projects
  for each row execute function private.prevent_org_change();

create trigger milestones_set_updated_at before update on public.milestones
  for each row execute function private.set_updated_at();
create trigger milestones_prevent_org_change before update on public.milestones
  for each row execute function private.prevent_org_change();

create trigger tasks_prepare_write before insert or update on public.tasks
  for each row execute function private.prepare_task_write();
create trigger tasks_set_updated_at before update on public.tasks
  for each row execute function private.set_updated_at();
create trigger tasks_prevent_org_change before update on public.tasks
  for each row execute function private.prevent_org_change();

create trigger task_comments_set_updated_at before update on public.task_comments
  for each row execute function private.set_updated_at();

create trigger documents_prepare_insert before insert on public.documents
  for each row execute function private.prepare_document_insert();
create trigger documents_set_updated_at before update on public.documents
  for each row execute function private.set_updated_at();
create trigger documents_prevent_org_change before update on public.documents
  for each row execute function private.prevent_org_change();

-- ---------- RLS ----------
alter table public.projects enable row level security;
alter table public.projects force row level security;
alter table public.project_members enable row level security;
alter table public.project_members force row level security;
alter table public.milestones enable row level security;
alter table public.milestones force row level security;
alter table public.tasks enable row level security;
alter table public.tasks force row level security;
alter table public.task_comments enable row level security;
alter table public.task_comments force row level security;
alter table public.documents enable row level security;
alter table public.documents force row level security;

create policy projects_select on public.projects
  for select to authenticated
  using (
    private.has_org_permission(organization_id, 'projects.view')
    or client_id in (select private.current_client_ids())
  );
create policy projects_insert on public.projects
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'projects.manage')
    and created_by = private.current_member_id(organization_id)
  );
create policy projects_update on public.projects
  for update to authenticated
  using (private.has_org_permission(organization_id, 'projects.manage'))
  with check (private.has_org_permission(organization_id, 'projects.manage'));

create policy project_members_select on public.project_members
  for select to authenticated using (private.has_org_permission(organization_id, 'projects.view'));
create policy project_members_insert on public.project_members
  for insert to authenticated with check (private.has_org_permission(organization_id, 'projects.manage'));
create policy project_members_update on public.project_members
  for update to authenticated
  using (private.has_org_permission(organization_id, 'projects.manage'))
  with check (private.has_org_permission(organization_id, 'projects.manage'));
create policy project_members_delete on public.project_members
  for delete to authenticated using (private.has_org_permission(organization_id, 'projects.manage'));

create policy milestones_select on public.milestones
  for select to authenticated
  using (
    private.has_org_permission(organization_id, 'projects.view')
    or exists (
      select 1 from public.projects p
      where p.id = milestones.project_id
        and p.client_id in (select private.current_client_ids())
    )
  );
create policy milestones_insert on public.milestones
  for insert to authenticated
  with check (
    (private.has_org_permission(organization_id, 'projects.manage')
      or (private.has_org_permission(organization_id, 'tasks.manage') and private.is_project_member(project_id)))
    and created_by = private.current_member_id(organization_id)
  );
create policy milestones_update on public.milestones
  for update to authenticated
  using (
    private.has_org_permission(organization_id, 'projects.manage')
    or (private.has_org_permission(organization_id, 'tasks.manage') and private.is_project_member(project_id))
  )
  with check (
    private.has_org_permission(organization_id, 'projects.manage')
    or (private.has_org_permission(organization_id, 'tasks.manage') and private.is_project_member(project_id))
  );

create policy tasks_select on public.tasks
  for select to authenticated
  using (
    private.has_org_permission(organization_id, 'tasks.view')
    or client_id in (select private.current_client_ids())
    or exists (
      select 1 from public.projects p
      where p.id = tasks.project_id
        and p.client_id in (select private.current_client_ids())
    )
  );
create policy tasks_insert on public.tasks
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'tasks.manage')
    and created_by = private.current_member_id(organization_id)
    and (
      private.has_org_permission(organization_id, 'projects.manage')
      or assignee_member_id = private.current_member_id(organization_id)
      or (project_id is not null and private.is_project_member(project_id))
    )
  );
create policy tasks_update on public.tasks
  for update to authenticated
  using (
    private.has_org_permission(organization_id, 'tasks.manage')
    and (
      private.has_org_permission(organization_id, 'projects.manage')
      or ((select m.assignee_member_id from public.tasks m where m.id = tasks.id) = private.current_member_id(organization_id))
      or (project_id is not null and private.is_project_member(project_id))
    )
  )
  with check (
    private.has_org_permission(organization_id, 'tasks.manage')
    and (
      private.has_org_permission(organization_id, 'projects.manage')
      or assignee_member_id = private.current_member_id(organization_id)
      or (project_id is not null and private.is_project_member(project_id))
    )
  );

create policy task_comments_select on public.task_comments
  for select to authenticated using (private.has_org_permission(organization_id, 'tasks.view'));
create policy task_comments_insert on public.task_comments
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'tasks.view')
    and author_member_id = private.current_member_id(organization_id)
  );
create policy task_comments_update_own on public.task_comments
  for update to authenticated
  using (author_member_id = private.current_member_id(organization_id))
  with check (author_member_id = private.current_member_id(organization_id));

create policy documents_select on public.documents
  for select to authenticated
  using (
    private.has_org_permission(organization_id, 'documents.view')
    or (visibility = 'client' and client_id in (select private.current_client_ids()))
  );
create policy documents_insert on public.documents
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'documents.manage')
    and uploaded_by_member = private.current_member_id(organization_id)
    and storage_path like (organization_id::text || '/%')
  );
create policy documents_update on public.documents
  for update to authenticated
  using (private.has_org_permission(organization_id, 'documents.manage'))
  with check (
    private.has_org_permission(organization_id, 'documents.manage')
    and storage_path like (organization_id::text || '/%')
  );
-- ============================================================
-- Agency OS · Phase 3 · 0006 services
-- services, service_packages, service_package_items (junction),
-- subscriptions, lead_services (junction), proposal_items.
-- ============================================================

create table public.services (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  name text not null check (length(btrim(name)) between 1 and 160),
  category text,
  description text,
  billing_type text not null default 'one_time' check (billing_type in ('one_time', 'monthly', 'quarterly', 'yearly')),
  unit_price numeric(14,2) not null default 0 check (unit_price >= 0),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, name)
);

create index services_org_active_idx on public.services (organization_id, is_active);

create table public.service_packages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  name text not null check (length(btrim(name)) between 1 and 160),
  description text,
  price numeric(14,2) not null default 0 check (price >= 0),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  billing_type text not null default 'monthly' check (billing_type in ('one_time', 'monthly', 'quarterly', 'yearly')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, name)
);

create table public.service_package_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  package_id uuid not null,
  service_id uuid not null,
  quantity integer not null default 1 check (quantity > 0),
  unique (package_id, service_id),
  constraint service_package_items_package_fk foreign key (organization_id, package_id)
    references public.service_packages(organization_id, id) on delete cascade,
  constraint service_package_items_service_fk foreign key (organization_id, service_id)
    references public.services(organization_id, id)
);

create index service_package_items_service_idx on public.service_package_items (service_id);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  client_id uuid not null,
  package_id uuid,
  name text not null check (length(btrim(name)) between 1 and 160),
  status text not null default 'active' check (status in ('active', 'paused', 'cancelled', 'expired')),
  billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly', 'quarterly', 'yearly')),
  price numeric(14,2) not null default 0 check (price >= 0),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  starts_on date not null default current_date,
  ends_on date,
  next_billing_date date,
  auto_renew boolean not null default true,
  notes text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (organization_id, id),
  constraint subscriptions_client_fk foreign key (organization_id, client_id)
    references public.clients(organization_id, id),
  constraint subscriptions_package_fk foreign key (organization_id, package_id)
    references public.service_packages(organization_id, id),
  constraint subscriptions_creator_fk foreign key (organization_id, created_by)
    references public.organization_members(organization_id, id),
  constraint subscriptions_dates_check check (ends_on is null or ends_on >= starts_on)
);

create index subscriptions_org_client_idx on public.subscriptions (organization_id, client_id, status);
create index subscriptions_next_billing_idx on public.subscriptions (organization_id, next_billing_date);

create table public.lead_services (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  lead_id uuid not null,
  service_id uuid not null,
  notes text,
  created_by uuid,
  created_at timestamptz not null default now(),
  unique (lead_id, service_id),
  constraint lead_services_lead_fk foreign key (organization_id, lead_id)
    references public.leads(organization_id, id) on delete cascade,
  constraint lead_services_service_fk foreign key (organization_id, service_id)
    references public.services(organization_id, id),
  constraint lead_services_creator_fk foreign key (organization_id, created_by)
    references public.organization_members(organization_id, id)
);

create index lead_services_service_idx on public.lead_services (service_id);

create table public.proposal_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  proposal_id uuid not null,
  service_id uuid,
  description text not null check (length(btrim(description)) between 1 and 400),
  quantity numeric(12,3) not null default 1 check (quantity > 0),
  unit_price numeric(14,2) not null default 0 check (unit_price >= 0),
  amount numeric(14,2) generated always as (round(quantity * unit_price, 2)) stored,
  position integer not null default 0,
  constraint proposal_items_proposal_fk foreign key (organization_id, proposal_id)
    references public.proposals(organization_id, id) on delete cascade,
  constraint proposal_items_service_fk foreign key (organization_id, service_id)
    references public.services(organization_id, id)
);

create index proposal_items_proposal_idx on public.proposal_items (proposal_id, position);

-- ---------- triggers ----------
create trigger services_set_updated_at before update on public.services
  for each row execute function private.set_updated_at();
create trigger service_packages_set_updated_at before update on public.service_packages
  for each row execute function private.set_updated_at();
create trigger subscriptions_set_updated_at before update on public.subscriptions
  for each row execute function private.set_updated_at();
create trigger subscriptions_prevent_org_change before update on public.subscriptions
  for each row execute function private.prevent_org_change();

-- Proposal totals: items are editable only while the proposal is a draft.
create or replace function private.recalc_proposal_totals(p_proposal_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub numeric(14,2);
  v_tax numeric(14,2);
  v_total numeric(14,2);
begin
  select coalesce(sum(amount), 0) into v_sub
  from public.proposal_items where proposal_id = p_proposal_id;

  select round(greatest(v_sub - discount_amount, 0) * tax_rate / 100.0, 2),
         greatest(v_sub - discount_amount, 0) + round(greatest(v_sub - discount_amount, 0) * tax_rate / 100.0, 2)
    into v_tax, v_total
  from public.proposals where id = p_proposal_id;

  update public.proposals
  set subtotal = v_sub, tax_amount = v_tax, total = v_total
  where id = p_proposal_id;
end;
$$;

create or replace function private.on_proposal_item_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_proposal uuid := coalesce(new.proposal_id, old.proposal_id);
  v_status text;
begin
  select status into v_status from public.proposals where id = v_proposal;
  if v_status is null then
    return null;
  end if;
  if v_status <> 'draft' then
    raise exception 'PROPOSAL_LOCKED' using errcode = 'P0001';
  end if;
  perform private.recalc_proposal_totals(v_proposal);
  return null;
end;
$$;

create or replace function private.on_proposal_header_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub numeric(14,2);
begin
  if new.tax_rate is distinct from old.tax_rate or new.discount_amount is distinct from old.discount_amount then
    select coalesce(sum(amount), 0) into v_sub from public.proposal_items where proposal_id = new.id;
    new.subtotal := v_sub;
    new.tax_amount := round(greatest(v_sub - new.discount_amount, 0) * new.tax_rate / 100.0, 2);
    new.total := greatest(v_sub - new.discount_amount, 0) + new.tax_amount;
  end if;
  if old.status <> 'draft' then
    if new.title is distinct from old.title
       or new.lead_id is distinct from old.lead_id
       or new.client_id is distinct from old.client_id
       or new.issue_date is distinct from old.issue_date
       or new.valid_until is distinct from old.valid_until
       or new.notes is distinct from old.notes
       or new.terms is distinct from old.terms
       or new.currency is distinct from old.currency then
      raise exception 'PROPOSAL_LOCKED' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger proposal_items_recalc after insert or update or delete on public.proposal_items
  for each row execute function private.on_proposal_item_change();
create trigger proposals_guard_update before update on public.proposals
  for each row execute function private.on_proposal_header_change();

-- ---------- RLS ----------
alter table public.services enable row level security;
alter table public.services force row level security;
alter table public.service_packages enable row level security;
alter table public.service_packages force row level security;
alter table public.service_package_items enable row level security;
alter table public.service_package_items force row level security;
alter table public.subscriptions enable row level security;
alter table public.subscriptions force row level security;
alter table public.lead_services enable row level security;
alter table public.lead_services force row level security;
alter table public.proposal_items enable row level security;
alter table public.proposal_items force row level security;

create policy services_select on public.services
  for select to authenticated using (private.has_org_permission(organization_id, 'services.view'));
create policy services_insert on public.services
  for insert to authenticated with check (private.has_org_permission(organization_id, 'services.manage'));
create policy services_update on public.services
  for update to authenticated
  using (private.has_org_permission(organization_id, 'services.manage'))
  with check (private.has_org_permission(organization_id, 'services.manage'));

create policy service_packages_select on public.service_packages
  for select to authenticated using (private.has_org_permission(organization_id, 'services.view'));
create policy service_packages_insert on public.service_packages
  for insert to authenticated with check (private.has_org_permission(organization_id, 'services.manage'));
create policy service_packages_update on public.service_packages
  for update to authenticated
  using (private.has_org_permission(organization_id, 'services.manage'))
  with check (private.has_org_permission(organization_id, 'services.manage'));

create policy service_package_items_select on public.service_package_items
  for select to authenticated using (private.has_org_permission(organization_id, 'services.view'));
create policy service_package_items_insert on public.service_package_items
  for insert to authenticated with check (private.has_org_permission(organization_id, 'services.manage'));
create policy service_package_items_update on public.service_package_items
  for update to authenticated
  using (private.has_org_permission(organization_id, 'services.manage'))
  with check (private.has_org_permission(organization_id, 'services.manage'));
create policy service_package_items_delete on public.service_package_items
  for delete to authenticated using (private.has_org_permission(organization_id, 'services.manage'));

create policy subscriptions_select on public.subscriptions
  for select to authenticated
  using (
    private.has_org_permission(organization_id, 'subscriptions.view')
    or client_id in (select private.current_client_ids())
  );
create policy subscriptions_insert on public.subscriptions
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'subscriptions.manage')
    and created_by = private.current_member_id(organization_id)
  );
create policy subscriptions_update on public.subscriptions
  for update to authenticated
  using (private.has_org_permission(organization_id, 'subscriptions.manage'))
  with check (private.has_org_permission(organization_id, 'subscriptions.manage'));

create policy lead_services_select on public.lead_services
  for select to authenticated using (private.has_org_permission(organization_id, 'leads.view'));
create policy lead_services_insert on public.lead_services
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'leads.edit')
    and created_by = private.current_member_id(organization_id)
  );
create policy lead_services_delete on public.lead_services
  for delete to authenticated using (private.has_org_permission(organization_id, 'leads.edit'));

create policy proposal_items_select on public.proposal_items
  for select to authenticated using (private.has_org_permission(organization_id, 'proposals.view'));
create policy proposal_items_insert on public.proposal_items
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'proposals.manage')
    and exists (select 1 from public.proposals p where p.id = proposal_id and p.status = 'draft')
  );
create policy proposal_items_update on public.proposal_items
  for update to authenticated
  using (
    private.has_org_permission(organization_id, 'proposals.manage')
    and exists (select 1 from public.proposals p where p.id = proposal_id and p.status = 'draft')
  )
  with check (
    private.has_org_permission(organization_id, 'proposals.manage')
    and exists (select 1 from public.proposals p where p.id = proposal_id and p.status = 'draft')
  );
create policy proposal_items_delete on public.proposal_items
  for delete to authenticated
  using (
    private.has_org_permission(organization_id, 'proposals.manage')
    and exists (select 1 from public.proposals p where p.id = proposal_id and p.status = 'draft')
  );
-- ============================================================
-- Agency OS · Phase 3 · 0007 finance
-- expense_categories, invoices, invoice_items, payments, expenses,
-- transactions and the money-movement triggers.
-- ============================================================

create table public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  name text not null check (length(btrim(name)) between 1 and 80),
  code text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name),
  unique (organization_id, id)
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  invoice_number text,
  client_id uuid not null,
  project_id uuid,
  subscription_id uuid,
  status text not null default 'draft' check (status in ('draft', 'sent', 'viewed', 'partial', 'paid', 'void')),
  issue_date date not null default current_date,
  due_date date not null default current_date,
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  discount_amount numeric(14,2) not null default 0 check (discount_amount >= 0),
  tax_rate numeric(6,3) not null default 0 check (tax_rate between 0 and 100),
  tax_amount numeric(14,2) not null default 0 check (tax_amount >= 0),
  total numeric(14,2) not null default 0 check (total >= 0),
  amount_paid numeric(14,2) not null default 0 check (amount_paid >= 0 and amount_paid <= total),
  balance_due numeric(14,2) generated always as (total - amount_paid) stored,
  notes text,
  terms text,
  sent_at timestamptz,
  viewed_at timestamptz,
  paid_at timestamptz,
  voided_at timestamptz,
  void_reason text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, invoice_number),
  constraint invoices_client_fk foreign key (organization_id, client_id)
    references public.clients(organization_id, id),
  constraint invoices_project_fk foreign key (organization_id, project_id)
    references public.projects(organization_id, id),
  constraint invoices_subscription_fk foreign key (organization_id, subscription_id)
    references public.subscriptions(organization_id, id),
  constraint invoices_creator_fk foreign key (organization_id, created_by)
    references public.organization_members(organization_id, id),
  constraint invoices_dates_check check (due_date >= issue_date),
  constraint invoices_void_check check (voided_at is null or status = 'void'),
  constraint invoices_void_reason_check check (void_reason is null or voided_at is not null)
);

create index invoices_org_client_status_due_idx on public.invoices (organization_id, client_id, status, due_date);
create index invoices_org_status_idx on public.invoices (organization_id, status);

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  invoice_id uuid not null,
  service_id uuid,
  description text not null check (length(btrim(description)) between 1 and 400),
  quantity numeric(12,3) not null default 1 check (quantity > 0),
  unit_price numeric(14,2) not null default 0 check (unit_price >= 0),
  amount numeric(14,2) generated always as (round(quantity * unit_price, 2)) stored,
  position integer not null default 0,
  unique (organization_id, id),
  constraint invoice_items_invoice_fk foreign key (organization_id, invoice_id)
    references public.invoices(organization_id, id) on delete cascade,
  constraint invoice_items_service_fk foreign key (organization_id, service_id)
    references public.services(organization_id, id)
);

create index invoice_items_invoice_idx on public.invoice_items (invoice_id, position);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  payment_number text,
  invoice_id uuid not null,
  client_id uuid not null,
  amount numeric(14,2) not null check (amount > 0),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  method text not null default 'bank_transfer' check (method in ('bank_transfer', 'card', 'cash', 'check', 'other')),
  reference text,
  paid_at timestamptz not null default now(),
  notes text,
  recorded_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  voided_at timestamptz,
  void_reason text,
  unique (organization_id, id),
  unique (organization_id, payment_number),
  constraint payments_invoice_fk foreign key (organization_id, invoice_id)
    references public.invoices(organization_id, id),
  constraint payments_client_fk foreign key (organization_id, client_id)
    references public.clients(organization_id, id),
  constraint payments_recorder_fk foreign key (organization_id, recorded_by)
    references public.organization_members(organization_id, id),
  constraint payments_void_check check (void_reason is null or voided_at is not null)
);

create index payments_invoice_idx on public.payments (invoice_id);
create index payments_org_date_idx on public.payments (organization_id, paid_at);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  expense_number text,
  category_id uuid,
  client_id uuid,
  project_id uuid,
  description text not null check (length(btrim(description)) between 1 and 400),
  amount numeric(14,2) not null check (amount > 0),
  tax_amount numeric(14,2) not null default 0 check (tax_amount >= 0),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  expense_date date not null default current_date,
  receipt_storage_path text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  submitted_by_member uuid not null,
  approved_by uuid,
  approved_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (organization_id, id),
  unique (organization_id, expense_number),
  constraint expenses_category_fk foreign key (organization_id, category_id)
    references public.expense_categories(organization_id, id),
  constraint expenses_client_fk foreign key (organization_id, client_id)
    references public.clients(organization_id, id),
  constraint expenses_project_fk foreign key (organization_id, project_id)
    references public.projects(organization_id, id),
  constraint expenses_submitter_fk foreign key (organization_id, submitted_by_member)
    references public.organization_members(organization_id, id),
  constraint expenses_approver_fk foreign key (organization_id, approved_by)
    references public.organization_members(organization_id, id),
  constraint expenses_approved_check check (status <> 'approved' or (approved_by is not null and approved_at is not null)),
  constraint expenses_rejected_check check (status <> 'rejected' or rejection_reason is not null)
);

create index expenses_org_status_date_idx on public.expenses (organization_id, status, expense_date);
create index expenses_org_submitter_idx on public.expenses (organization_id, submitted_by_member);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  transaction_date date not null default current_date,
  type text not null check (type in ('income', 'expense')),
  category text not null check (category in ('invoice_payment', 'expense', 'refund', 'adjustment')),
  amount numeric(14,2) not null check (amount > 0),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  client_id uuid,
  invoice_id uuid,
  payment_id uuid,
  expense_id uuid,
  project_id uuid,
  description text,
  created_by uuid,
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  constraint transactions_client_fk foreign key (organization_id, client_id)
    references public.clients(organization_id, id),
  constraint transactions_invoice_fk foreign key (organization_id, invoice_id)
    references public.invoices(organization_id, id),
  constraint transactions_payment_fk foreign key (organization_id, payment_id)
    references public.payments(organization_id, id),
  constraint transactions_expense_fk foreign key (organization_id, expense_id)
    references public.expenses(organization_id, id),
  constraint transactions_project_fk foreign key (organization_id, project_id)
    references public.projects(organization_id, id),
  constraint transactions_creator_fk foreign key (organization_id, created_by)
    references public.organization_members(organization_id, id)
);

create index transactions_org_date_idx on public.transactions (organization_id, transaction_date desc);
create index transactions_org_type_idx on public.transactions (organization_id, type, category);

-- ---------- triggers ----------
create trigger expense_categories_set_updated_at before update on public.expense_categories
  for each row execute function private.set_updated_at();
create trigger invoices_assign_number before insert on public.invoices
  for each row execute function private.assign_document_number('invoice_number', 'invoice');
create trigger invoices_set_updated_at before update on public.invoices
  for each row execute function private.set_updated_at();
create trigger invoices_prevent_org_change before update on public.invoices
  for each row execute function private.prevent_org_change();
create trigger payments_assign_number before insert on public.payments
  for each row execute function private.assign_document_number('payment_number', 'payment');
create trigger payments_set_updated_at before update on public.payments
  for each row execute function private.set_updated_at();
create trigger payments_prevent_org_change before update on public.payments
  for each row execute function private.prevent_org_change();
create trigger expenses_assign_number before insert on public.expenses
  for each row execute function private.assign_document_number('expense_number', 'expense');
create trigger expenses_set_updated_at before update on public.expenses
  for each row execute function private.set_updated_at();
create trigger expenses_prevent_org_change before update on public.expenses
  for each row execute function private.prevent_org_change();

-- invoice totals from items
create or replace function private.recalc_invoice_totals(p_invoice_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub numeric(14,2);
  v_rate numeric(6,3);
  v_disc numeric(14,2);
  v_tax numeric(14,2);
  v_total numeric(14,2);
begin
  select coalesce(sum(amount), 0) into v_sub from public.invoice_items where invoice_id = p_invoice_id;
  select tax_rate, discount_amount into v_rate, v_disc from public.invoices where id = p_invoice_id;
  v_tax := round(greatest(v_sub - v_disc, 0) * v_rate / 100.0, 2);
  v_total := greatest(v_sub - v_disc, 0) + v_tax;
  update public.invoices
  set subtotal = v_sub, tax_amount = v_tax, total = v_total, updated_at = now()
  where id = p_invoice_id;
end;
$$;

create or replace function private.on_invoice_item_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice uuid := coalesce(new.invoice_id, old.invoice_id);
  v_status text;
begin
  select status into v_status from public.invoices where id = v_invoice;
  if v_status is null then return null; end if;
  if v_status <> 'draft' then
    raise exception 'INVOICE_LOCKED' using errcode = 'P0001';
  end if;
  perform private.recalc_invoice_totals(v_invoice);
  return null;
end;
$$;

create or replace function private.on_invoice_header_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub numeric(14,2);
begin
  if new.tax_rate is distinct from old.tax_rate or new.discount_amount is distinct from old.discount_amount then
    select coalesce(sum(amount), 0) into v_sub from public.invoice_items where invoice_id = new.id;
    new.subtotal := v_sub;
    new.tax_amount := round(greatest(v_sub - new.discount_amount, 0) * new.tax_rate / 100.0, 2);
    new.total := greatest(v_sub - new.discount_amount, 0) + new.tax_amount;
    if new.total < new.amount_paid then
      raise exception 'INVOICE_PAID_EXCEEDS_TOTAL' using errcode = '23514';
    end if;
  end if;
  if old.status <> 'draft' then
    if new.client_id is distinct from old.client_id
       or new.currency is distinct from old.currency
       or new.issue_date is distinct from old.issue_date then
      raise exception 'INVOICE_LOCKED' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger invoice_items_recalc after insert or update or delete on public.invoice_items
  for each row execute function private.on_invoice_item_change();
create trigger invoices_guard_update before update on public.invoices
  for each row execute function private.on_invoice_header_change();

-- payment application: recompute invoice amount_paid, status, ledger row
create or replace function private.apply_payment_to_invoice(p_invoice_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_paid numeric(14,2);
  v_total numeric(14,2);
  v_status text;
  v_paid_at timestamptz;
begin
  select total, status into v_total, v_status from public.invoices where id = p_invoice_id for update;
  if v_status = 'void' then
    return;
  end if;
  select coalesce(sum(amount), 0) into v_paid
  from public.payments where invoice_id = p_invoice_id and voided_at is null;

  if v_paid >= v_total and v_total > 0 then
    v_status := 'paid';
    select coalesce(p.paid_at, now()) into v_paid_at
    from public.payments p
    where p.invoice_id = p_invoice_id and p.voided_at is null
    order by p.paid_at desc limit 1;
  elsif v_paid > 0 then
    v_status := 'partial';
    v_paid_at := null;
  else
    v_paid_at := null;
    if v_status in ('paid', 'partial') then
      v_status := 'sent';
    end if;
  end if;

  update public.invoices
  set amount_paid = v_paid,
      status = v_status,
      paid_at = v_paid_at,
      updated_at = now()
  where id = p_invoice_id;
end;
$$;

create or replace function private.on_payment_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.recorded_by := coalesce(new.recorded_by, private.current_member_id(new.organization_id));
  new.client_id := coalesce(new.client_id, (select client_id from public.invoices where id = new.invoice_id));
  new.currency := coalesce(new.currency, (select currency from public.invoices where id = new.invoice_id));
  new.payment_number := coalesce(new.payment_number, private.next_document_number(new.organization_id, 'payment'));
  return new;
end;
$$;

create or replace function private.on_payment_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.apply_payment_to_invoice(new.invoice_id);
  insert into public.transactions (organization_id, type, category, amount, currency, client_id, invoice_id, payment_id, description, created_by)
  values (new.organization_id, 'income', 'invoice_payment', new.amount, new.currency, new.client_id, new.invoice_id, new.id,
          'Payment ' || new.payment_number || ' received', new.recorded_by);
  return null;
end;
$$;

create or replace function private.on_payment_void()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.voided_at is not null then
    raise exception 'PAYMENT_VOID_IMMUTABLE' using errcode = 'P0001';
  end if;
  if new.voided_at is not null and old.voided_at is null then
    if new.amount is distinct from old.amount or new.invoice_id is distinct from old.invoice_id then
      raise exception 'PAYMENT_VOID_FIELD_IMMUTABLE' using errcode = 'P0001';
    end if;
    insert into public.transactions (organization_id, type, category, amount, currency, client_id, invoice_id, payment_id, description, created_by)
    values (new.organization_id, 'expense', 'refund', new.amount, new.currency, new.client_id, new.invoice_id, new.id,
            'Void reversal for payment ' || new.payment_number, private.current_member_id(new.organization_id));
    perform private.apply_payment_to_invoice(new.invoice_id);
  end if;
  return new;
end;
$$;

create trigger payments_prepare_insert before insert on public.payments
  for each row execute function private.on_payment_insert();
create trigger payments_after_insert after insert on public.payments
  for each row execute function private.on_payment_after_insert();
create trigger payments_handle_void before update on public.payments
  for each row execute function private.on_payment_void();

-- expense posting to ledger on approval
create or replace function private.on_expense_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.submitted_by_member := coalesce(new.submitted_by_member, private.current_member_id(new.organization_id));
  new.expense_number := coalesce(new.expense_number, private.next_document_number(new.organization_id, 'expense'));
  return new;
end;
$$;

create or replace function private.on_expense_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status <> 'pending' and (
       new.amount is distinct from old.amount
       or new.category_id is distinct from old.category_id
       or new.client_id is distinct from old.client_id
       or new.project_id is distinct from old.project_id
       or new.description is distinct from old.description
       or new.expense_date is distinct from old.expense_date
       or new.tax_amount is distinct from old.tax_amount
       or new.currency is distinct from old.currency
     ) then
    raise exception 'EXPENSE_IMMUTABLE' using errcode = 'P0001';
  end if;
  if old.status = 'pending' and new.status = 'approved' then
    new.approved_by := coalesce(new.approved_by, private.current_member_id(new.organization_id));
    new.approved_at := coalesce(new.approved_at, now());
    insert into public.transactions (organization_id, type, category, amount, currency, client_id, expense_id, project_id, description, created_by)
    values (new.organization_id, 'expense', 'expense', new.amount + new.tax_amount, new.currency, new.client_id, new.id, new.project_id,
            'Expense ' || new.expense_number || ' approved', new.approved_by);
  end if;
  if old.status = 'pending' and new.status = 'rejected' then
    new.approved_by := coalesce(new.approved_by, private.current_member_id(new.organization_id));
    new.approved_at := coalesce(new.approved_at, now());
  end if;
  if old.status <> 'pending' and new.status <> old.status then
    raise exception 'EXPENSE_STATUS_FINAL' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger expenses_prepare_insert before insert on public.expenses
  for each row execute function private.on_expense_insert();
create trigger expenses_handle_update before update on public.expenses
  for each row execute function private.on_expense_update();

-- ---------- RLS ----------
alter table public.expense_categories enable row level security;
alter table public.expense_categories force row level security;
alter table public.invoices enable row level security;
alter table public.invoices force row level security;
alter table public.invoice_items enable row level security;
alter table public.invoice_items force row level security;
alter table public.payments enable row level security;
alter table public.payments force row level security;
alter table public.expenses enable row level security;
alter table public.expenses force row level security;
alter table public.transactions enable row level security;
alter table public.transactions force row level security;

create policy expense_categories_select on public.expense_categories
  for select to authenticated
  using (
    private.has_org_permission(organization_id, 'finance.view')
    or private.has_org_permission(organization_id, 'expenses.create')
  );
create policy expense_categories_insert on public.expense_categories
  for insert to authenticated with check (private.has_org_permission(organization_id, 'finance.settings.manage'));
create policy expense_categories_update on public.expense_categories
  for update to authenticated
  using (private.has_org_permission(organization_id, 'finance.settings.manage'))
  with check (private.has_org_permission(organization_id, 'finance.settings.manage'));

create policy invoices_select on public.invoices
  for select to authenticated
  using (
    private.has_org_permission(organization_id, 'invoices.view')
    or client_id in (select private.current_client_ids())
  );
create policy invoices_insert on public.invoices
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'invoices.manage')
    and created_by = private.current_member_id(organization_id)
  );
create policy invoices_update on public.invoices
  for update to authenticated
  using (private.has_org_permission(organization_id, 'invoices.manage'))
  with check (private.has_org_permission(organization_id, 'invoices.manage'));

create policy invoice_items_select on public.invoice_items
  for select to authenticated
  using (
    private.has_org_permission(organization_id, 'invoices.view')
    or exists (select 1 from public.invoices i where i.id = invoice_id and i.client_id in (select private.current_client_ids()) and i.status <> 'draft')
  );
create policy invoice_items_insert on public.invoice_items
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'invoices.manage')
    and exists (select 1 from public.invoices i where i.id = invoice_id and i.status = 'draft')
  );
create policy invoice_items_update on public.invoice_items
  for update to authenticated
  using (
    private.has_org_permission(organization_id, 'invoices.manage')
    and exists (select 1 from public.invoices i where i.id = invoice_id and i.status = 'draft')
  )
  with check (
    private.has_org_permission(organization_id, 'invoices.manage')
    and exists (select 1 from public.invoices i where i.id = invoice_id and i.status = 'draft')
  );
create policy invoice_items_delete on public.invoice_items
  for delete to authenticated
  using (
    private.has_org_permission(organization_id, 'invoices.manage')
    and exists (select 1 from public.invoices i where i.id = invoice_id and i.status = 'draft')
  );

create policy payments_select on public.payments
  for select to authenticated
  using (
    private.has_org_permission(organization_id, 'payments.view')
    or client_id in (select private.current_client_ids())
  );
create policy payments_insert on public.payments
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'payments.manage')
    and recorded_by = private.current_member_id(organization_id)
  );
create policy payments_update on public.payments
  for update to authenticated
  using (private.has_org_permission(organization_id, 'payments.manage'))
  with check (private.has_org_permission(organization_id, 'payments.manage'));

create policy expenses_select on public.expenses
  for select to authenticated
  using (
    private.has_org_permission(organization_id, 'expenses.view')
    or submitted_by_member = private.current_member_id(organization_id)
  );
create policy expenses_insert on public.expenses
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'expenses.create')
    and submitted_by_member = private.current_member_id(organization_id)
  );
create policy expenses_update on public.expenses
  for update to authenticated
  using (
    private.has_org_permission(organization_id, 'expenses.approve')
    or (submitted_by_member = private.current_member_id(organization_id) and status = 'pending')
  )
  with check (
    private.has_org_permission(organization_id, 'expenses.approve')
    or (submitted_by_member = private.current_member_id(organization_id) and status = 'pending')
  );

create policy transactions_select on public.transactions
  for select to authenticated using (private.has_org_permission(organization_id, 'transactions.view'));
-- transactions are append-only through triggers; no insert/update/delete policies.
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
-- ============================================================
-- Agency OS · Phase 3 · 0009 backend functions (RPCs)
-- All security definer, all re-check the caller.
-- ============================================================

-- ---------- convert_lead_to_client ----------
create or replace function public.convert_lead_to_client(
  p_lead_id uuid,
  p_client_data jsonb default '{}'::jsonb,
  p_contact_data jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lead public.leads%rowtype;
  v_member uuid;
  v_org uuid;
  v_client_id uuid;
  v_name text;
  v_status text;
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;
  if p_client_data is null or jsonb_typeof(p_client_data) <> 'object' then
    raise exception 'INVALID_CLIENT_DATA' using errcode = '22023';
  end if;

  select * into v_lead from public.leads where id = p_lead_id for update;
  if not found then
    raise exception 'LEAD_NOT_FOUND' using errcode = 'P0002';
  end if;
  v_org := v_lead.organization_id;
  v_member := private.current_member_id(v_org);
  if v_member is null or not private.has_org_permission(v_org, 'leads.convert') then
    raise exception 'PERMISSION_DENIED' using errcode = '42501';
  end if;
  if v_lead.archived_at is not null then
    raise exception 'LEAD_ARCHIVED' using errcode = 'P0001';
  end if;
  if v_lead.converted_at is not null or v_lead.converted_client_id is not null or v_lead.status = 'converted' then
    raise exception 'LEAD_ALREADY_CONVERTED' using errcode = 'P0001';
  end if;

  v_name := btrim(coalesce(
    nullif(p_client_data ->> 'name', ''),
    nullif(btrim(concat_ws(' ', v_lead.first_name, v_lead.last_name)), ''),
    v_lead.company_name,
    ''
  ));
  if v_name = '' then
    raise exception 'CLIENT_NAME_REQUIRED' using errcode = '22023';
  end if;
  v_status := coalesce(nullif(p_client_data ->> 'status', ''), 'active');
  if v_status not in ('active', 'inactive') then
    raise exception 'INVALID_CLIENT_STATUS' using errcode = '22023';
  end if;

  insert into public.clients (
    organization_id, name, industry, website, email, phone, status,
    account_manager_member_id, source_lead_id, converted_at, converted_by,
    onboarding_date, tags, internal_notes, created_by
  )
  values (
    v_org,
    v_name,
    p_client_data ->> 'industry',
    p_client_data ->> 'website',
    coalesce(nullif(p_client_data ->> 'email', ''), v_lead.email),
    coalesce(nullif(p_client_data ->> 'phone', ''), v_lead.phone),
    v_status,
    coalesce(
      nullif(p_client_data ->> 'account_manager_member_id', '')::uuid,
      v_lead.owner_member_id
    ),
    p_lead_id,
    now(),
    v_member,
    nullif(p_client_data ->> 'onboarding_date', '')::date,
    coalesce(
      (select array_agg(t) from jsonb_array_elements_text(coalesce(p_client_data -> 'tags', '[]'::jsonb)) as t),
      '{}'::text[]
    ),
    p_client_data ->> 'internal_notes',
    v_member
  )
  returning id into v_client_id;

  if p_contact_data is not null and jsonb_typeof(p_contact_data) = 'object'
     and coalesce(p_contact_data ->> 'first_name', '') <> '' then
    if coalesce(p_contact_data ->> 'email', '') <> ''
       and (p_contact_data ->> 'email') !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
      raise exception 'INVALID_CONTACT_EMAIL' using errcode = '22023';
    end if;
    insert into public.client_contacts (
      organization_id, client_id, first_name, last_name, email, phone, job_title, is_primary, created_by
    )
    values (
      v_org,
      v_client_id,
      btrim(p_contact_data ->> 'first_name'),
      p_contact_data ->> 'last_name',
      coalesce(nullif(p_contact_data ->> 'email', ''), v_lead.email),
      coalesce(nullif(p_contact_data ->> 'phone', ''), v_lead.phone),
      p_contact_data ->> 'job_title',
      true,
      v_member
    );
  end if;

  update public.leads
  set status = 'converted',
      converted_at = now(),
      converted_by = v_member,
      converted_client_id = v_client_id
  where id = p_lead_id;

  insert into public.lead_activities (organization_id, lead_id, type, summary, details, created_by)
  values (v_org, p_lead_id, 'conversion', 'Lead converted to client', 'Client id: ' || v_client_id::text, v_member);

  perform private.log_activity(v_org, 'sales', 'convert', 'lead', p_lead_id,
          'Lead converted to client ' || v_name,
          jsonb_build_object('lead_id', p_lead_id, 'client_id', v_client_id));

  return v_client_id;
exception
  when others then
    raise;
end;
$$;

-- ---------- onboard_client ----------
create or replace function public.onboard_client(
  p_client_id uuid,
  p_package_id uuid default null,
  p_start_date date default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid;
  v_org uuid;
  v_client public.clients%rowtype;
  v_pkg public.service_packages%rowtype;
  v_start date := coalesce(p_start_date, current_date);
  v_sub_id uuid;
  v_cycle text;
  v_next date;
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;
  select * into v_client from public.clients where id = p_client_id;
  if not found then raise exception 'CLIENT_NOT_FOUND' using errcode = 'P0002'; end if;
  v_org := v_client.organization_id;
  v_member := private.current_member_id(v_org);
  if v_member is null or not private.has_org_permission(v_org, 'clients.edit') then
    raise exception 'PERMISSION_DENIED' using errcode = '42501';
  end if;

  update public.clients
  set status = 'active',
      onboarding_date = coalesce(onboarding_date, v_start),
      account_manager_member_id = coalesce(account_manager_member_id, v_member),
      updated_at = now()
  where id = p_client_id;

  if p_package_id is not null then
    select * into v_pkg from public.service_packages where id = p_package_id and organization_id = v_org;
    if not found then raise exception 'PACKAGE_NOT_FOUND' using errcode = 'P0002'; end if;
    if v_pkg.billing_type in ('monthly', 'quarterly', 'yearly') then
      v_cycle := v_pkg.billing_type;
      v_next := case v_cycle
        when 'monthly' then v_start + interval '1 month'
        when 'quarterly' then v_start + interval '3 months'
        when 'yearly' then v_start + interval '1 year'
      end::date;
      insert into public.subscriptions (
        organization_id, client_id, package_id, name, status, billing_cycle, price, currency,
        starts_on, next_billing_date, auto_renew, created_by
      )
      values (
        v_org, p_client_id, p_package_id, v_pkg.name, 'active', v_cycle, v_pkg.price, v_pkg.currency,
        v_start, v_next, true, v_member
      )
      returning id into v_sub_id;
    end if;
  end if;

  perform private.log_activity(v_org, 'clients', 'update', 'client', p_client_id,
          'Client onboarded', jsonb_build_object('package_id', p_package_id, 'subscription_id', v_sub_id));

  return jsonb_build_object('client_id', p_client_id, 'subscription_id', v_sub_id);
end;
$$;

-- ---------- generate_invoice ----------
create or replace function public.generate_invoice(
  p_client_id uuid,
  p_items jsonb,
  p_options jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid;
  v_org uuid;
  v_client public.clients%rowtype;
  v_invoice_id uuid;
  v_item jsonb;
  v_idx integer := 0;
  v_issue date := coalesce((p_options ->> 'issue_date')::date, current_date);
  v_due date := coalesce((p_options ->> 'due_date')::date, current_date + 30);
  v_tax numeric(6,3) := coalesce((p_options ->> 'tax_rate')::numeric, 0);
  v_disc numeric(14,2) := coalesce((p_options ->> 'discount_amount')::numeric, 0);
  v_currency char(3);
  v_desc text;
  v_qty numeric(12,3);
  v_price numeric(14,2);
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'INVOICE_ITEMS_REQUIRED' using errcode = '22023';
  end if;
  select * into v_client from public.clients where id = p_client_id;
  if not found then raise exception 'CLIENT_NOT_FOUND' using errcode = 'P0002'; end if;
  v_org := v_client.organization_id;
  v_member := private.current_member_id(v_org);
  if v_member is null or not private.has_org_permission(v_org, 'invoices.manage') then
    raise exception 'PERMISSION_DENIED' using errcode = '42501';
  end if;
  v_currency := coalesce(nullif(p_options ->> 'currency', ''), v_client is not null, 'USD');
  if v_currency is null then v_currency := 'USD'; end if;

  insert into public.invoices (
    organization_id, client_id, project_id, status, issue_date, due_date,
    currency, tax_rate, discount_amount, notes, terms, created_by
  )
  values (
    v_org, p_client_id, nullif(p_options ->> 'project_id', '')::uuid, 'draft', v_issue, v_due,
    v_currency, v_tax, v_disc, p_options ->> 'notes', p_options ->> 'terms', v_member
  )
  returning id into v_invoice_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_desc := btrim(coalesce(v_item ->> 'description', ''));
    if v_desc = '' then raise exception 'INVOICE_ITEM_DESCRIPTION_REQUIRED' using errcode = '22023'; end if;
    v_qty := coalesce((v_item ->> 'quantity')::numeric, 1);
    v_price := coalesce((v_item ->> 'unit_price')::numeric, 0);
    if v_qty <= 0 or v_price < 0 then
      raise exception 'INVALID_INVOICE_ITEM_VALUES' using errcode = '22023';
    end if;
    insert into public.invoice_items (organization_id, invoice_id, service_id, description, quantity, unit_price, position)
    values (
      v_org, v_invoice_id,
      nullif(v_item ->> 'service_id', '')::uuid,
      v_desc, v_qty, v_price, v_idx
    );
    v_idx := v_idx + 1;
  end loop;

  perform private.log_activity(v_org, 'finance', 'create', 'invoice', v_invoice_id,
          'Invoice generated', jsonb_build_object('client_id', p_client_id, 'items', jsonb_array_length(p_items)));
  return v_invoice_id;
end;
$$;

-- ---------- record_payment ----------
create or replace function public.record_payment(
  p_invoice_id uuid,
  p_amount numeric,
  p_method text default 'bank_transfer',
  p_reference text default null,
  p_paid_at timestamptz default now(),
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid;
  v_org uuid;
  v_invoice public.invoices%rowtype;
  v_payment_id uuid;
  v_balance numeric(14,2);
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'INVALID_PAYMENT_AMOUNT' using errcode = '22023';
  end if;
  if p_method not in ('bank_transfer', 'card', 'cash', 'check', 'other') then
    raise exception 'INVALID_PAYMENT_METHOD' using errcode = '22023';
  end if;

  select * into v_invoice from public.invoices where id = p_invoice_id for update;
  if not found then raise exception 'INVOICE_NOT_FOUND' using errcode = 'P0002'; end if;
  v_org := v_invoice.organization_id;
  v_member := private.current_member_id(v_org);
  if v_member is null or not private.has_org_permission(v_org, 'payments.manage') then
    raise exception 'PERMISSION_DENIED' using errcode = '42501';
  end if;
  if v_invoice.status in ('draft', 'void') then
    raise exception 'INVOICE_NOT_PAYABLE' using errcode = 'P0001';
  end if;
  v_balance := v_invoice.total - v_invoice.amount_paid;
  if p_amount > v_balance then
    raise exception 'PAYMENT_EXCEEDS_BALANCE' using errcode = 'P0001';
  end if;

  insert into public.payments (
    organization_id, invoice_id, client_id, amount, currency, method, reference, paid_at, notes, recorded_by
  )
  values (
    v_org, p_invoice_id, v_invoice.client_id, p_amount, v_invoice.currency, p_method, p_reference, p_paid_at, p_notes, v_member
  )
  returning id into v_payment_id;

  perform private.log_activity(v_org, 'finance', 'payment', 'payment', v_payment_id,
          'Payment recorded', jsonb_build_object('invoice_id', p_invoice_id, 'amount', p_amount));
  return v_payment_id;
end;
$$;

-- ---------- create_notification ----------
create or replace function public.create_notification(
  p_org uuid,
  p_user uuid,
  p_title text,
  p_body text default null,
  p_type text default 'system',
  p_link text default null,
  p_module text default null,
  p_entity_type text default null,
  p_entity_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_title is null or btrim(p_title) = '' then
    raise exception 'NOTIFICATION_TITLE_REQUIRED' using errcode = '22023';
  end if;
  if p_type not in ('system', 'task', 'meeting', 'invoice', 'payment', 'lead', 'project', 'support', 'approval') then
    p_type := 'system';
  end if;

  if auth.uid() is not null and not private.is_org_member(p_org) then
    raise exception 'PERMISSION_DENIED' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.organization_members m where m.organization_id = p_org and m.user_id = p_user and m.status = 'active'
  ) and not exists (
    select 1 from public.client_users cu where cu.organization_id = p_org and cu.user_id = p_user and cu.status = 'active'
  ) then
    raise exception 'INVALID_RECIPIENT' using errcode = 'P0001';
  end if;

  insert into public.notifications (organization_id, user_id, type, title, body, link, module, entity_type, entity_id)
  values (p_org, p_user, p_type, btrim(p_title), p_body, p_link, p_module, p_entity_type, p_entity_id)
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------- mark_notifications_read ----------
create or replace function public.mark_notifications_read(
  p_notification_id uuid default null,
  p_all boolean default false
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;
  if p_all then
    update public.notifications set read_at = now()
    where user_id = auth.uid() and read_at is null;
  elsif p_notification_id is not null then
    update public.notifications set read_at = now()
    where id = p_notification_id and user_id = auth.uid() and read_at is null;
  else
    return 0;
  end if;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------- update_project_status ----------
create or replace function public.update_project_status(
  p_project_id uuid,
  p_status text,
  p_progress integer default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project public.projects%rowtype;
  v_member uuid;
  v_allowed boolean := false;
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;
  if p_status not in ('planning', 'active', 'on_hold', 'review', 'completed', 'cancelled') then
    raise exception 'INVALID_PROJECT_STATUS' using errcode = '22023';
  end if;
  select * into v_project from public.projects where id = p_project_id for update;
  if not found then raise exception 'PROJECT_NOT_FOUND' using errcode = 'P0002'; end if;
  v_member := private.current_member_id(v_project.organization_id);
  if v_member is null then
    raise exception 'PERMISSION_DENIED' using errcode = '42501';
  end if;
  if private.has_org_permission(v_project.organization_id, 'projects.manage') then
    v_allowed := true;
  elsif private.has_org_permission(v_project.organization_id, 'tasks.manage')
        and (v_project.manager_member_id = v_member or private.is_project_member(p_project_id)) then
    v_allowed := true;
  end if;
  if not v_allowed then
    raise exception 'PERMISSION_DENIED' using errcode = '42501';
  end if;

  update public.projects
  set status = p_status,
      progress = coalesce(p_progress, progress),
      completed_at = case when p_status = 'completed' then coalesce(completed_at, now()) else (case when p_status <> 'completed' then null else completed_at end) end,
      updated_at = now()
  where id = p_project_id;

  perform private.log_activity(v_project.organization_id, 'operations', 'status_change', 'project', p_project_id,
          'Project status changed to ' || p_status, jsonb_build_object('status', p_status, 'progress', p_progress));

  -- notify the project manager when someone else moves the project
  if v_project.manager_member_id is not null and v_project.manager_member_id <> v_member then
    perform public.create_notification(
      v_project.organization_id,
      (select user_id from public.organization_members where id = v_project.manager_member_id),
      'Project status updated',
      v_project.name || ' is now ' || p_status,
      'project',
      '/app/operations/projects/' || p_project_id,
      'operations',
      'project',
      p_project_id
    );
  end if;
end;
$$;

-- ---------- notification triggers ----------
create or replace function private.notify_task_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_assignee_user uuid;
begin
  if new.assignee_member_id is not null
     and (tg_op = 'INSERT' or new.assignee_member_id is distinct from old.assignee_member_id) then
    select user_id into v_assignee_user from public.organization_members where id = new.assignee_member_id;
    if v_assignee_user is not null and v_assignee_user is distinct from auth.uid() then
      perform public.create_notification(
        new.organization_id, v_assignee_user, 'Task assigned to you',
        new.title, 'task', '/app/operations/tasks', 'operations', 'task', new.id
      );
    end if;
  end if;
  return new;
end;
$$;

create trigger tasks_notify_assignment after insert or update of assignee_member_id on public.tasks
  for each row execute function private.notify_task_assignment();

create or replace function private.notify_support_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin record;
begin
  if new.created_by_client_user is not null then
    for v_admin in
      select m.user_id from public.organization_members m
      where m.organization_id = new.organization_id and m.role in ('admin', 'manager') and m.status = 'active'
    loop
      perform public.create_notification(
        new.organization_id, v_admin.user_id, 'New support request',
        new.subject, 'support', '/app/system/notifications', 'system', 'support_request', new.id
      );
    end loop;
  end if;
  return new;
end;
$$;

create trigger support_requests_notify_insert after insert on public.support_requests
  for each row execute function private.notify_support_request();

-- ---------- grant execute to authenticated ----------
grant execute on function public.convert_lead_to_client(uuid, jsonb, jsonb) to authenticated;
grant execute on function public.onboard_client(uuid, uuid, date) to authenticated;
grant execute on function public.generate_invoice(uuid, jsonb, jsonb) to authenticated;
grant execute on function public.record_payment(uuid, numeric, text, text, timestamptz, text) to authenticated;
grant execute on function public.create_notification(uuid, uuid, text, text, text, text, text, text, uuid) to authenticated;
grant execute on function public.mark_notifications_read(uuid, boolean) to authenticated;
grant execute on function public.update_project_status(uuid, text, integer) to authenticated;
-- ============================================================
-- Agency OS · Phase 3 · 0010 storage
-- Buckets and storage.objects policies. Mirrors table visibility.
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 2097152,
    array['image/png', 'image/jpeg', 'image/webp', 'image/gif']),
  ('documents', 'documents', false, 26214400,
    array['application/pdf', 'image/png', 'image/jpeg', 'image/webp',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          'application/zip', 'text/csv', 'text/plain', 'video/mp4']),
  ('proposals', 'proposals', false, 26214400,
    array['application/pdf', 'image/png', 'image/jpeg', 'image/webp',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          'application/zip', 'text/csv', 'text/plain', 'video/mp4']),
  ('agreements', 'agreements', false, 26214400,
    array['application/pdf', 'image/png', 'image/jpeg', 'image/webp',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/zip', 'text/csv', 'text/plain']),
  ('invoices', 'invoices', false, 26214400,
    array['application/pdf', 'image/png', 'image/jpeg', 'text/csv', 'text/plain']),
  ('deliverables', 'deliverables', false, 26214400,
    array['application/pdf', 'image/png', 'image/jpeg', 'image/webp',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/zip', 'text/plain', 'video/mp4'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- path helpers (empty search_path safe: split_part is in pg_catalog)
create or replace function private.file_org_id(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(p_name, '/', 1)::uuid
  end;
$$;

create or replace function private.file_visibility(p_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case split_part(p_name, '/', 2)
    when 'internal' then 'internal'
    when 'client' then 'client'
    else 'internal'
  end;
$$;

create or replace function private.file_client_id(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(p_name, '/', 2) = 'client'
         and split_part(p_name, '/', 3) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(p_name, '/', 3)::uuid
  end;
$$;

-- ---------- policies ----------
-- avatars: public read, own folder write
drop policy if exists avatars_public_read on storage.objects;
create policy avatars_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'avatars');

drop policy if exists avatars_owner_write on storage.objects;
create policy avatars_owner_write on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and split_part(name, '/', 1) = auth.uid()::text
  );

drop policy if exists avatars_owner_update on storage.objects;
create policy avatars_owner_update on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and split_part(name, '/', 1) = auth.uid()::text)
  with check (bucket_id = 'avatars' and split_part(name, '/', 1) = auth.uid()::text);

drop policy if exists avatars_owner_delete on storage.objects;
create policy avatars_owner_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and split_part(name, '/', 1) = auth.uid()::text);

-- documents: internal read documents.view, client read own /client/ path, write documents.manage
drop policy if exists documents_read on storage.objects;
create policy documents_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'documents' and (
      (private.file_visibility(name) = 'internal'
       and private.has_org_permission(private.file_org_id(name), 'documents.view'))
      or (private.file_visibility(name) = 'client'
          and private.file_client_id(name) in (select private.current_client_ids()))
    )
  );

drop policy if exists documents_write on storage.objects;
create policy documents_write on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'documents'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'documents.manage')
  );

drop policy if exists documents_update on storage.objects;
create policy documents_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'documents'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'documents.manage')
  )
  with check (
    bucket_id = 'documents'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'documents.manage')
  );

drop policy if exists documents_delete on storage.objects;
create policy documents_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'documents'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'documents.manage')
  );

-- proposals
drop policy if exists proposals_read on storage.objects;
create policy proposals_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'proposals' and (
      (private.file_visibility(name) = 'internal'
       and private.has_org_permission(private.file_org_id(name), 'proposals.view'))
      or (private.file_visibility(name) = 'client'
          and private.file_client_id(name) in (select private.current_client_ids()))
    )
  );

drop policy if exists proposals_write on storage.objects;
create policy proposals_write on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'proposals'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'proposals.manage')
  );

drop policy if exists proposals_update on storage.objects;
create policy proposals_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'proposals'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'proposals.manage')
  )
  with check (
    bucket_id = 'proposals'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'proposals.manage')
  );

drop policy if exists proposals_delete on storage.objects;
create policy proposals_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'proposals'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'proposals.manage')
  );

-- agreements
drop policy if exists agreements_read on storage.objects;
create policy agreements_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'agreements' and (
      (private.file_visibility(name) = 'internal'
       and private.has_org_permission(private.file_org_id(name), 'agreements.view'))
      or (private.file_visibility(name) = 'client'
          and private.file_client_id(name) in (select private.current_client_ids()))
    )
  );

drop policy if exists agreements_write on storage.objects;
create policy agreements_write on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'agreements'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'agreements.manage')
  );

drop policy if exists agreements_update on storage.objects;
create policy agreements_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'agreements'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'agreements.manage')
  )
  with check (
    bucket_id = 'agreements'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'agreements.manage')
  );

drop policy if exists agreements_delete on storage.objects;
create policy agreements_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'agreements'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'agreements.manage')
  );

-- invoices
drop policy if exists invoices_read on storage.objects;
create policy invoices_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'invoices' and (
      (private.file_visibility(name) = 'internal'
       and private.has_org_permission(private.file_org_id(name), 'invoices.view'))
      or (private.file_visibility(name) = 'client'
          and private.file_client_id(name) in (select private.current_client_ids()))
    )
  );

drop policy if exists invoices_write on storage.objects;
create policy invoices_write on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'invoices'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'invoices.manage')
  );

drop policy if exists invoices_update on storage.objects;
create policy invoices_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'invoices'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'invoices.manage')
  )
  with check (
    bucket_id = 'invoices'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'invoices.manage')
  );

drop policy if exists invoices_delete on storage.objects;
create policy invoices_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'invoices'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'invoices.manage')
  );

-- deliverables
drop policy if exists deliverables_read on storage.objects;
create policy deliverables_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'deliverables' and (
      (private.file_visibility(name) = 'internal'
       and private.has_org_permission(private.file_org_id(name), 'tasks.view'))
      or (private.file_visibility(name) = 'client'
          and private.file_client_id(name) in (select private.current_client_ids()))
    )
  );

drop policy if exists deliverables_write on storage.objects;
create policy deliverables_write on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'deliverables'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'deliverables.manage')
  );

drop policy if exists deliverables_update on storage.objects;
create policy deliverables_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'deliverables'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'deliverables.manage')
  )
  with check (
    bucket_id = 'deliverables'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'deliverables.manage')
  );

drop policy if exists deliverables_delete on storage.objects;
create policy deliverables_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'deliverables'
    and private.file_visibility(name) = 'internal'
    and private.has_org_permission(private.file_org_id(name), 'deliverables.manage')
  );
-- ============================================================
-- Agency OS · Phase 3 · 0011 grants
-- Lock down anon, grant authenticated, unlock service_role.
-- ============================================================

grant usage on schema public to anon, authenticated, service_role;
grant usage on schema private to authenticated, service_role;

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all functions in schema public from anon;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated, service_role;

revoke all on all functions in schema public from public;
grant execute on all functions in schema public to authenticated, service_role;

-- Future objects created by the migration role inherit the same grants.
alter default privileges in schema public
  revoke all on tables from anon;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant usage, select on sequences to authenticated, service_role;
alter default privileges in schema private
  revoke all on functions from public;
alter default privileges in schema private
  grant execute on functions to authenticated, service_role;
alter default privileges in schema public
  grant execute on functions to authenticated, service_role;
-- ============================================================
-- Agency OS · Phase 6 · 0012 pipeline
-- pipeline_stages, deals
-- ============================================================

create table public.pipeline_stages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  position integer not null default 0,
  probability integer not null default 0 check (probability between 0 and 100),
  tone text not null default 'info' check (tone in ('info','primary','violet','warning','success','danger')),
  is_terminal boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id)
);

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 200),
  client_id uuid,
  lead_id uuid,
  value numeric(14,2) not null default 0 check (value >= 0),
  stage_id uuid not null,
  owner_member_id uuid,
  expected_close_at timestamptz,
  next_step text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  constraint deals_client_fk foreign key (organization_id, client_id) references public.clients(organization_id, id),
  constraint deals_lead_fk foreign key (organization_id, lead_id) references public.leads(organization_id, id),
  constraint deals_stage_fk foreign key (organization_id, stage_id) references public.pipeline_stages(organization_id, id),
  constraint deals_owner_fk foreign key (organization_id, owner_member_id) references public.organization_members(organization_id, id)
);

create index pipeline_stages_org_idx on public.pipeline_stages (organization_id, position);
create index deals_org_stage_idx on public.deals (organization_id, stage_id);

create trigger pipeline_stages_set_updated_at before update on public.pipeline_stages
  for each row execute function private.set_updated_at();
create trigger deals_set_updated_at before update on public.deals
  for each row execute function private.set_updated_at();
create trigger pipeline_stages_prevent_org_change before update on public.pipeline_stages
  for each row execute function private.prevent_org_change();
create trigger deals_prevent_org_change before update on public.deals
  for each row execute function private.prevent_org_change();

-- seed default stages for each new organization
create or replace function private.seed_pipeline_stages()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.pipeline_stages (organization_id, name, position, probability, tone, is_terminal) values
    (new.id, 'Prospect', 1, 10, 'info', false),
    (new.id, 'Qualified', 2, 30, 'primary', false),
    (new.id, 'Proposal', 3, 50, 'violet', false),
    (new.id, 'Negotiation', 4, 70, 'warning', false),
    (new.id, 'Won', 5, 100, 'success', true),
    (new.id, 'Lost', 6, 0, 'danger', true);
  return new;
end;
$$;

create trigger organizations_seed_pipeline_stages after insert on public.organizations
  for each row execute function private.seed_pipeline_stages();

-- ---------- RLS ----------
alter table public.pipeline_stages enable row level security;
alter table public.pipeline_stages force row level security;
alter table public.deals enable row level security;
alter table public.deals force row level security;

create policy pipeline_stages_select on public.pipeline_stages
  for select to authenticated using (private.has_org_permission(organization_id, 'pipeline.view'));
create policy pipeline_stages_manage on public.pipeline_stages
  for all to authenticated
  using (private.has_org_permission(organization_id, 'pipeline.stages.manage'))
  with check (private.has_org_permission(organization_id, 'pipeline.stages.manage'));

create policy deals_select on public.deals
  for select to authenticated using (private.has_org_permission(organization_id, 'pipeline.view'));
create policy deals_insert on public.deals
  for insert to authenticated with check (private.has_org_permission(organization_id, 'pipeline.manage'));
create policy deals_update on public.deals
  for update to authenticated
  using (private.has_org_permission(organization_id, 'pipeline.manage'))
  with check (private.has_org_permission(organization_id, 'pipeline.manage'));
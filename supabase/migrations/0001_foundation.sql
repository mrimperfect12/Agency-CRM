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

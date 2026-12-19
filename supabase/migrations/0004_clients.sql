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

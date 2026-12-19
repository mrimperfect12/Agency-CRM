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

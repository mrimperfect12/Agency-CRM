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

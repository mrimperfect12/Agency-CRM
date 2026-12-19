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
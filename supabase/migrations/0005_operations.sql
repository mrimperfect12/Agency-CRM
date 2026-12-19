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

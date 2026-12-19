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

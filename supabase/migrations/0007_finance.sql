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

-- F-04: harden private.next_document_number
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
  if auth.uid() is not null and not private.is_org_member(p_org) then
    raise exception 'PERMISSION_DENIED' using errcode = '42501';
  end if;

  if p_doc_type not in ('invoice', 'proposal', 'lead', 'client', 'project', 'payment', 'expense', 'agreement', 'support') then
    raise exception 'INVALID_DOC_TYPE' using errcode = '22023';
  end if;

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
  end into v_prefix;

  insert into public.document_sequences (organization_id, doc_type, year, last_number)
  values (p_org, p_doc_type, v_year, 1)
  on conflict (organization_id, doc_type, year)
  do update set last_number = public.document_sequences.last_number + 1
  returning last_number into v_num;

  return v_prefix || '-' || v_year || '-' || lpad(v_num::text, 4, '0');
end;
$$;

grant execute on function private.next_document_number(uuid, text) to authenticated, service_role;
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

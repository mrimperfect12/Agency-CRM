-- F-19: restrict avatar listing to organization peers
drop policy if exists avatars_public_read on storage.objects;
create policy avatars_public_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'avatars'
    and split_part(name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and private.shares_org((split_part(name, '/', 1))::uuid)
  );
-- Promote an existing Supabase Auth user to admin.
-- Usage (psql):
--   psql "$DATABASE_URL" -v admin_email='you@example.com' -f supabase/seed_admin.sql
-- The email must already exist in auth.users (create it in Authentication -> Users first).
do $$
declare
  v_email text := :'admin_email';
  v_user_id uuid;
  v_org_id uuid;
  v_member_id uuid;
begin
  select id into v_user_id from auth.users where email = v_email;
  if v_user_id is null then
    raise exception 'User not found. Create the user in Authentication -> Users first.' using errcode = 'P0001';
  end if;

  insert into public.organizations (name, slug)
  values ('Agency CRM', 'agency-crm')
  on conflict (slug) do update set name = excluded.name
  returning id into v_org_id;

  insert into public.organization_members (organization_id, user_id, role, status)
  values (v_org_id, v_user_id, 'admin', 'active')
  on conflict (organization_id, user_id) do update set role = 'admin', status = 'active'
  returning id into v_member_id;

  insert into public.profiles (id, full_name, email)
  values (v_user_id, 'Admin', v_email)
  on conflict (id) do update set email = excluded.email;

  raise notice 'Admin ready. org_id=%, member_id=%', v_org_id, v_member_id;
end $$;
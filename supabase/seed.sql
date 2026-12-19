-- Dev seed only. Never run against production.
-- Creates one organization and one admin user (password: ChangeMe123!).
create extension if not exists pgcrypto;

do $$
declare
  v_user uuid := gen_random_uuid();
  v_org  uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, encrypted_password, raw_user_meta_data, email_confirmed_at)
  values (v_user, 'admin@agency.local', crypt('ChangeMe123!', gen_salt('bf')),
          '{"full_name":"Agency Admin"}'::jsonb, now());

  insert into public.organizations (id, name, slug, email)
  values (v_org, 'Agency Demo', 'agency-demo', 'admin@agency.local');

  insert into public.organization_members (organization_id, user_id, role, status, joined_at)
  values (v_org, v_user, 'admin', 'active', now());
end $$;

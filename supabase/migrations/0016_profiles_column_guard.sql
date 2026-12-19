-- F-17: profiles column guard
revoke update on public.profiles from authenticated;
grant update (full_name, phone, job_title, avatar_url) on public.profiles to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, avatar_url, is_portal_user)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email,
    new.raw_user_meta_data ->> 'avatar_url',
    coalesce((new.raw_app_meta_data ->> 'is_portal_user')::boolean, false)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
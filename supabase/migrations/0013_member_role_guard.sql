-- F-01: prevent privilege escalation when inserting organization members
create or replace function private.guard_member_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    if new.role in ('admin', 'manager') and not private.is_admin(new.organization_id) then
      raise exception 'ROLE_ASSIGNMENT_FORBIDDEN' using errcode = '42501';
    end if;
    if not private.is_admin(new.organization_id) and new.status is distinct from 'invited' then
      raise exception 'MEMBER_STATUS_FORBIDDEN' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists organization_members_guard_insert on public.organization_members;
create trigger organization_members_guard_insert before insert on public.organization_members
  for each row execute function private.guard_member_insert();

drop policy if exists organization_members_insert_manage on public.organization_members;
create policy organization_members_insert_manage on public.organization_members
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'team.manage')
    and (role not in ('admin', 'manager') or private.is_admin(organization_id))
  );

-- Accept an invitation for the signed-in user.
create or replace function public.accept_invitation()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'UNAUTHENTICATED' using errcode = '42501';
  end if;
  update public.organization_members
    set status = 'active', joined_at = coalesce(joined_at, now())
    where user_id = auth.uid() and status = 'invited';
  update public.client_users
    set status = 'active'
    where user_id = auth.uid() and status = 'invited';
end;
$$;

grant execute on function public.accept_invitation() to authenticated, service_role;
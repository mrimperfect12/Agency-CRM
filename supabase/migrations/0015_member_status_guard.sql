-- F-09: member status guard and last-admin protection
create or replace function private.guard_member_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.organization_id is distinct from old.organization_id or new.user_id is distinct from old.user_id then
    raise exception 'MEMBER_IDENTITY_IMMUTABLE' using errcode = 'P0001';
  end if;

  if auth.uid() is not null then
    if old.role = 'admin'
       and (new.role is distinct from old.role or new.status is distinct from old.status)
       and not private.is_admin(old.organization_id) then
      raise exception 'ROLE_CHANGE_FORBIDDEN' using errcode = '42501';
    end if;

    if old.user_id = auth.uid()
       and (new.role is distinct from old.role or new.status is distinct from old.status) then
      raise exception 'SELF_CHANGE_FORBIDDEN' using errcode = '42501';
    end if;

    if old.status = 'invited' and new.status = 'active'
       and not private.is_admin(old.organization_id) then
      raise exception 'STATUS_CHANGE_FORBIDDEN' using errcode = '42501';
    end if;

    if new.role is distinct from old.role
       and not private.has_org_permission(old.organization_id, 'team.roles.manage') then
      raise exception 'ROLE_CHANGE_FORBIDDEN' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

create or replace function private.guard_last_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return coalesce(new, old);
  end if;

  if tg_op = 'UPDATE' then
    if old.role = 'admin' and old.status = 'active'
       and (new.role is distinct from 'admin' or new.status is distinct from 'active') then
      if not exists (
        select 1 from public.organization_members m
        where m.organization_id = old.organization_id
          and m.role = 'admin'
          and m.status = 'active'
          and m.id <> old.id
      ) then
        raise exception 'LAST_ADMIN_PROTECTED' using errcode = 'P0001';
      end if;
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    if old.role = 'admin' and old.status = 'active' then
      if not exists (
        select 1 from public.organization_members m
        where m.organization_id = old.organization_id
          and m.role = 'admin'
          and m.status = 'active'
          and m.id <> old.id
      ) then
        raise exception 'LAST_ADMIN_PROTECTED' using errcode = 'P0001';
      end if;
    end if;
    return old;
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists organization_members_last_admin on public.organization_members;
create trigger organization_members_last_admin before update or delete on public.organization_members
  for each row execute function private.guard_last_admin();
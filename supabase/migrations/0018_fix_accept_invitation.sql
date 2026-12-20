-- Fix invite acceptance regression.
-- Allow an invited user to activate their own membership (status invited -> active)
-- without changing their role or the row identity. This transition is checked
-- before the SELF_CHANGE and STATUS_CHANGE guards. Every other self-change and
-- every non-admin activation of another member still raises.
create or replace function private.guard_member_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_accept_invite boolean;
begin
  if new.organization_id is distinct from old.organization_id or new.user_id is distinct from old.user_id then
    raise exception 'MEMBER_IDENTITY_IMMUTABLE' using errcode = 'P0001';
  end if;

  v_accept_invite :=
    auth.uid() is not null
    and old.user_id = auth.uid()
    and old.status = 'invited'
    and new.status = 'active'
    and new.role = old.role;

  if auth.uid() is not null then
    if not v_accept_invite then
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
    end if;

    if new.role is distinct from old.role
       and not private.has_org_permission(old.organization_id, 'team.roles.manage') then
      raise exception 'ROLE_CHANGE_FORBIDDEN' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

grant execute on function private.guard_member_change() to authenticated, service_role;

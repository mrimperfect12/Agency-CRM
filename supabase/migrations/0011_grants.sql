-- ============================================================
-- Agency OS · Phase 3 · 0011 grants
-- Lock down anon, grant authenticated, unlock service_role.
-- ============================================================

grant usage on schema public to anon, authenticated, service_role;
grant usage on schema private to authenticated, service_role;

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all functions in schema public from anon;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated, service_role;

revoke all on all functions in schema public from public;
grant execute on all functions in schema public to authenticated, service_role;

-- Future objects created by the migration role inherit the same grants.
alter default privileges in schema public
  revoke all on tables from anon;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant usage, select on sequences to authenticated, service_role;
alter default privileges in schema private
  revoke all on functions from public;
alter default privileges in schema private
  grant execute on functions to authenticated, service_role;
alter default privileges in schema public
  grant execute on functions to authenticated, service_role;

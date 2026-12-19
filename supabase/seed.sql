-- Dev seed only. Reference data only: never creates auth.users rows or passwords.
-- Run only with: psql ... -c "set app.allow_seed = 'on';" -f supabase/seed.sql
do $$
begin
  if coalesce(current_setting('app.allow_seed', true), '') <> 'on' then
    raise exception 'SEED_DISABLED: set app.allow_seed=on before running seed.sql' using errcode = 'P0001';
  end if;
end $$;
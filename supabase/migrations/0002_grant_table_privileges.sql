-- Grant explicit schema, table, sequence, and function privileges required by
-- Supabase PostgREST on newer projects where default public table grants are disabled.

grant usage on schema public to anon, authenticated, service_role;

grant all on all tables in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;

grant all on all sequences in schema public to authenticated, service_role;
grant execute on function public.is_workspace_member(uuid) to authenticated, service_role;

alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant all on sequences to authenticated, service_role;

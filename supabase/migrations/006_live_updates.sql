-- ============================================================
-- Live updates: tell each person's open album when something changes.
-- Row level security still decides who hears about which rows.
-- ============================================================

do $$
declare
  t text;
begin
  foreach t in array array['albums', 'chapters', 'pages', 'memories', 'memory_notes', 'partner_requests'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

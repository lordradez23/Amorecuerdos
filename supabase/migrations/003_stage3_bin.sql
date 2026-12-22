-- ============================================================
-- Our Pages — Stage 3 Migration
-- Bin view + auto-purge for items deleted > 30 days ago
-- Run in Supabase SQL Editor AFTER 001 and 002
-- ============================================================

-- View: items in the bin (deleted but within 30 days)
create or replace view public.bin_items as
  select
    'memory'  as item_type,
    m.id,
    m.deleted_at,
    m.caption as label,
    c.album_id
  from public.memories m
  join public.pages p    on p.id = m.page_id
  join public.chapters c on c.id = p.chapter_id
  where m.deleted_at is not null
    and m.deleted_at > now() - interval '30 days'

  union all

  select
    'page' as item_type,
    p.id,
    p.deleted_at,
    'Page ' || p.position::text as label,
    c.album_id
  from public.pages p
  join public.chapters c on c.id = p.chapter_id
  where p.deleted_at is not null
    and p.deleted_at > now() - interval '30 days'

  union all

  select
    'chapter' as item_type,
    c.id,
    c.deleted_at,
    c.title as label,
    c.album_id
  from public.chapters c
  where c.deleted_at is not null
    and c.deleted_at > now() - interval '30 days';

-- Purge function: hard-delete items older than 30 days
-- Schedule this via Supabase pg_cron (Dashboard → Database → Extensions → pg_cron)
create or replace function public.purge_bin()
returns void
language plpgsql
security definer
as $$
begin
  delete from public.memories  where deleted_at < now() - interval '30 days';
  delete from public.pages     where deleted_at < now() - interval '30 days';
  delete from public.chapters  where deleted_at < now() - interval '30 days';
end;
$$;

-- To schedule daily purge (run once in SQL editor after enabling pg_cron extension):
-- select cron.schedule('purge-bin', '0 3 * * *', 'select public.purge_bin()');

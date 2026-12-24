-- ============================================================
-- Restoring a photo never hides it behind another one, and files
-- can be deleted along with the memories they belong to.
-- ============================================================

-- Puts a photo back. If its spot has been filled since, it takes a free one
-- on the same page, or a new page at the end of the chapter.
-- Runs as the caller, so row level security applies.
create or replace function public.restore_memory(memory_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  target  record;
  spot    int;
  onto    uuid;
begin
  select m.page_id, m.slot, p.chapter_id, p.layout
    into target
    from public.memories m
    join public.pages p    on p.id = m.page_id    and p.deleted_at is null
    join public.chapters c on c.id = p.chapter_id and c.deleted_at is null
   where m.id = memory_id and m.deleted_at is not null
     for update of p;
  if not found then
    raise exception 'This photo is no longer in the bin.';
  end if;

  onto := target.page_id;
  select s into spot
    from generate_series(1, case target.layout
           when 'single' then 1 when 'two' then 2 when 'three' then 3 else 4 end) s
   where not exists (
     select 1 from public.memories o
      where o.page_id = target.page_id and o.slot = s and o.deleted_at is null)
   order by s <> target.slot, s
   limit 1;

  if spot is null then
    insert into public.pages (chapter_id, layout, position)
    select target.chapter_id, 'single', max(position) + 1
      from public.pages where chapter_id = target.chapter_id
    returning id into onto;
    spot := 1;
  end if;

  update public.memories
     set deleted_at = null, page_id = onto, slot = spot
   where id = memory_id;
end;
$$;

revoke execute on function public.restore_memory(uuid) from public, anon;
grant  execute on function public.restore_memory(uuid) to authenticated;

-- Photos that came from the other person's album keep their old folder, so
-- check the memory as well, as the select policies do
drop policy if exists "originals_delete" on storage.objects;
create policy "originals_delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'originals' and (
      public.is_album_member((storage.foldername(name))[1]::uuid)
      or public.can_access_memory((storage.foldername(name))[2])
    )
  );

drop policy if exists "thumbs_delete" on storage.objects;
create policy "thumbs_delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'thumbs' and (
      public.is_album_member((storage.foldername(name))[1]::uuid)
      or public.can_access_memory((storage.foldername(name))[2])
    )
  );

-- It was never scheduled, and it left the files behind. /api/empty-bin
-- replaces it.
drop function if exists public.purge_bin();

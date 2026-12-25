-- ============================================================
-- Notes become a conversation: any number each, not one per person
-- ============================================================

alter table public.memory_notes drop constraint memory_notes_memory_id_author_id_key;
alter table public.memory_notes add constraint memory_notes_length check (length(note) between 1 and 1000);

-- Either of you can read them all, but only change your own
create policy "notes_update_own" on public.memory_notes as restrictive for update to authenticated
  using (author_id = auth.uid());
create policy "notes_delete_own" on public.memory_notes as restrictive for delete to authenticated
  using (author_id = auth.uid());

-- Leaves a job telling the caller's partner about a note they just wrote.
-- Null if there is no partner, or they have notifications off.
create function public.notify_note(note_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  partner uuid;
  sender  text;
  words   text;
  photo   uuid;
begin
  select case when a.member_a = auth.uid() then a.member_b else a.member_a end, p.display_name, n.note, n.memory_id
    into partner, sender, words, photo
    from public.memory_notes n
    join public.profiles p  on p.id = n.author_id
    join public.memories m  on m.id = n.memory_id
    join public.pages pg    on pg.id = m.page_id
    join public.chapters c  on c.id = pg.chapter_id
    join public.albums a    on a.id = c.album_id
   where n.id = note_id and n.author_id = auth.uid();
  if partner is null then return null; end if;

  return private.add_push_job(partner, sender || ' left a note', left(words, 140), '/#photo-' || photo);
end;
$$;

revoke execute on function public.notify_note(uuid) from public, anon;
grant execute on function public.notify_note(uuid) to authenticated;

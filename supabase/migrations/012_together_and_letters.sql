-- ============================================================
-- The day you got together, and letters that open on a date
-- ============================================================

alter table public.albums add column together_since date;
grant update (together_since) on public.albums to authenticated;

create table public.letters (
  id          uuid primary key default gen_random_uuid(),
  album_id    uuid not null references public.albums(id) on delete cascade,
  author_id   uuid not null references public.profiles(id) on delete cascade,
  body        text not null check (length(body) between 1 and 10000),
  photo       text check (photo like author_id::text || '/%'), -- in the letters bucket
  opens_at    timestamptz not null, -- midnight where the author is
  told_at     timestamptz,          -- when the reader was told that it has opened
  created_at  timestamptz not null default now()
);
create index letters_album on public.letters (album_id);
create index letters_author on public.letters (author_id);

alter table public.letters enable row level security;
revoke all on public.letters from anon, authenticated;
grant select, delete on public.letters to authenticated;
grant insert (album_id, author_id, body, photo, opens_at) on public.letters to authenticated;

-- Until it opens, the database hands a letter to nobody but its author
create policy "letters_select" on public.letters for select to authenticated
  using (public.is_album_member(album_id) and (author_id = auth.uid() or opens_at <= now()));
create policy "letters_insert" on public.letters for insert to authenticated
  with check (public.is_album_member(album_id) and author_id = auth.uid() and opens_at > now());
-- It can be taken back while sealed. After that it belongs to you both.
create policy "letters_delete" on public.letters for delete to authenticated
  using (author_id = auth.uid() and opens_at > now());

-- The envelopes waiting for you: that they exist and when they open, nothing else
create function public.sealed_letters()
returns table (id uuid, author_id uuid, opens_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.author_id, l.opens_at
    from public.letters l
   where public.is_album_member(l.album_id) and l.author_id <> auth.uid() and l.opens_at > now();
$$;

-- ---- Photos, under {author_id}/ and as secret as their letter ----

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('letters', 'letters', false, 10485760, array['image/jpeg']);

create policy "letters_photo_select" on storage.objects for select to authenticated
  using (bucket_id = 'letters' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.letters l where l.photo = objects.name)
  ));
create policy "letters_photo_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'letters' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "letters_photo_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'letters' and (storage.foldername(name))[1] = auth.uid()::text
    and not exists (select 1 from public.letters l where l.photo = objects.name));

-- ---- Notifications ----

create function private.time_zone_of(person uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce((select time_zone from private.push_subscriptions
                    where user_id = person order by updated_at desc limit 1), 'UTC');
$$;

-- Leaves a job telling the caller's partner that a letter is waiting
create function public.notify_letter(letter_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  reader uuid;
  sender text;
  opens  timestamptz;
begin
  select case when a.member_a = auth.uid() then a.member_b else a.member_a end, p.display_name, l.opens_at
    into reader, sender, opens
    from public.letters l
    join public.albums a   on a.id = l.album_id
    join public.profiles p on p.id = l.author_id
   where l.id = letter_id and l.author_id = auth.uid();
  if reader is null then return null; end if;

  return private.add_push_job(reader, sender || ' wrote you a letter',
    'It opens on ' || to_char(opens at time zone private.time_zone_of(reader), 'FMDD FMMonth YYYY') || '.', '/#letters');
end;
$$;

-- Runs every hour. The day a letter opens, its reader hears at 8 in the morning.
create function private.send_opened_letters()
returns int
language plpgsql
set search_path = ''
as $$
declare
  letter record;
  job    uuid;
  sent   int := 0;
begin
  for letter in
    select l.id, p.display_name as sender,
           case when a.member_a = l.author_id then a.member_b else a.member_a end as reader
      from public.letters l
      join public.albums a   on a.id = l.album_id and a.member_b is not null
      join public.profiles p on p.id = l.author_id
     where l.opens_at <= now() and l.told_at is null
       for update of l
  loop
    continue when extract(hour from now() at time zone private.time_zone_of(letter.reader)) < 8;
    update public.letters set told_at = now() where id = letter.id;
    job := private.add_push_job(letter.reader, 'Your letter from ' || letter.sender || ' has opened', 'Tap to read it.', '/#letters');
    if job is not null then
      perform net.http_post(
        url  := 'https://amorecuerdos.vercel.app/api/push',
        body := jsonb_build_object('job', job)
      );
      sent := sent + 1;
    end if;
  end loop;
  return sent;
end;
$$;

revoke execute on function public.sealed_letters(), public.notify_letter(uuid),
  private.time_zone_of(uuid), private.send_opened_letters() from public, anon, authenticated;
grant execute on function public.sealed_letters(), public.notify_letter(uuid) to authenticated;

select cron.schedule('opened-letters', '0 * * * *', 'select private.send_opened_letters()');

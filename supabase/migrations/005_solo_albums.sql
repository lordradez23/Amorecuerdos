-- ============================================================
-- Our Pages — Stage 5 Migration
-- Everyone gets an album at sign-up. Partners find each other by
-- username, and accepting a request combines the two albums.
-- Run in Supabase SQL Editor AFTER 001 to 004. Safe to re-run.
-- ============================================================

-- An album with no member_b belongs to one person who hasn't connected yet
alter table public.albums alter column member_b drop not null;

-- ============================================================
-- SIGN-UP: create the profile and a solo album
-- ============================================================
create or replace function private.create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    new.raw_user_meta_data ->> 'username',
    new.raw_user_meta_data ->> 'display_name'
  );
  insert into public.albums (member_a) values (new.id);
  return new;
end;
$$;

-- Existing accounts that don't have an album yet
insert into public.albums (member_a)
select p.id from public.profiles p
where not exists (
  select 1 from public.albums a where p.id in (a.member_a, a.member_b)
);

-- ============================================================
-- FINDING A PARTNER
-- ============================================================

-- Exact username only, so nobody can browse the list of users
create or replace function public.find_partner(name text)
returns table (id uuid, username text, display_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.display_name
  from public.profiles p
  where p.username = lower(ltrim(trim(name), '@'))
    and p.id <> auth.uid();
$$;

revoke execute on function public.find_partner(text) from public, anon;
grant  execute on function public.find_partner(text) to authenticated;

-- You can read your own profile, your partner's, and those of people
-- you have a request with
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or exists (
      select 1 from public.albums a
      where auth.uid() in (a.member_a, a.member_b)
        and profiles.id in (a.member_a, a.member_b)
    )
    or exists (
      select 1 from public.partner_requests r
      where auth.uid() in (r.from_user, r.to_user)
        and profiles.id in (r.from_user, r.to_user)
    )
  );

-- ============================================================
-- PARTNER REQUESTS: always to a person, no more invite links
-- ============================================================
drop function if exists public.accept_invite(text);
-- Unused links can't be accepted any more, and would block a new request
update public.partner_requests set status = 'cancelled'
  where status = 'pending' and to_user is null;
alter table public.partner_requests
  drop column if exists invite_token,
  drop column if exists expires_at;

drop policy if exists "requests_insert" on public.partner_requests;
create policy "requests_insert" on public.partner_requests for insert to authenticated
  with check (from_user = auth.uid() and to_user <> auth.uid() and status = 'pending');

-- Accepting moves my chapters into the sender's album, which becomes shared.
-- Only accept_request() can call this.
create or replace function private.accept_partner_request(request_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me          uuid := auth.uid();
  req         public.partner_requests;
  my_album    uuid;
  their_album uuid;
  last_pos    int;
begin
  -- One acceptance at a time, so nobody can end up with two partners
  perform pg_advisory_xact_lock(hashtext('our_pages.accept_partner_request'));

  select * into req from public.partner_requests where id = request_id for update;

  if me is null
    or req.id is null
    or req.status <> 'pending'
    or req.to_user is distinct from me
    or req.from_user = me
  then
    raise exception 'This request is no longer valid';
  end if;

  select id into my_album    from public.albums where member_a = me            and member_b is null;
  select id into their_album from public.albums where member_a = req.from_user and member_b is null;

  if my_album is null or their_album is null then
    raise exception 'One of you is already sharing an album';
  end if;

  -- My chapters go after theirs, binned ones included
  select coalesce(max(position), 0) into last_pos
    from public.chapters where album_id = their_album;
  update public.chapters
    set album_id = their_album, position = position + last_pos
    where album_id = my_album;

  update public.albums set member_b = me where id = their_album;
  delete from public.albums where id = my_album;

  update public.partner_requests set status = 'accepted' where id = req.id;
  update public.partner_requests set status = 'cancelled'
    where status = 'pending'
      and (from_user in (me, req.from_user) or to_user in (me, req.from_user));

  return their_album;
end;
$$;

-- ============================================================
-- STORAGE: files keep the folder of the album they were uploaded to, so
-- after combining albums access has to follow the memory instead.
-- Path: {album_id}/{memory_id}/{original|thumb}.{ext}
-- ============================================================
create or replace function public.can_access_memory(memory_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memories m
    join public.pages p    on p.id = m.page_id
    join public.chapters c on c.id = p.chapter_id
    where m.id::text = memory_id
      and public.is_album_member(c.album_id)
  );
$$;

revoke execute on function public.can_access_memory(text) from public, anon;
grant  execute on function public.can_access_memory(text) to authenticated;

drop policy if exists "originals_select" on storage.objects;
create policy "originals_select" on storage.objects for select to authenticated
  using (
    bucket_id = 'originals' and (
      public.is_album_member((storage.foldername(name))[1]::uuid)
      or public.can_access_memory((storage.foldername(name))[2])
    )
  );

drop policy if exists "thumbs_select" on storage.objects;
create policy "thumbs_select" on storage.objects for select to authenticated
  using (
    bucket_id = 'thumbs' and (
      public.is_album_member((storage.foldername(name))[1]::uuid)
      or public.can_access_memory((storage.foldername(name))[2])
    )
  );

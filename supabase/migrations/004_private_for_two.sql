-- ============================================================
-- Our Pages — Stage 4 Migration
-- Sign-up allowlist, working invites, tighter privacy
-- Run in Supabase SQL Editor AFTER 001, 002 and 003. Safe to re-run.
--
-- THEN add your two email addresses (see README, step 3). Until you do,
-- nobody can sign up.
-- ============================================================

-- Not exposed through the Supabase API, so the browser can never read it
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ============================================================
-- SIGN-UP: only allowlisted emails, and every user gets a profile
-- ============================================================
create table if not exists private.allowed_emails (
  email text primary key check (email = lower(email))
);

create or replace function private.check_email_allowed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from private.allowed_emails where email = lower(new.email)
  ) then
    raise exception 'This email is not allowed to sign up';
  end if;
  return new;
end;
$$;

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
  return new;
end;
$$;

drop trigger if exists check_email_allowed on auth.users;
create trigger check_email_allowed
  before insert on auth.users
  for each row execute function private.check_email_allowed();

drop trigger if exists create_profile on auth.users;
create trigger create_profile
  after insert on auth.users
  for each row execute function private.create_profile();

-- Repair accounts that signed up before the trigger existed
insert into public.profiles (id, username, display_name)
select
  u.id,
  coalesce(u.raw_user_meta_data ->> 'username', 'user_' || left(u.id::text, 8)),
  coalesce(u.raw_user_meta_data ->> 'display_name', split_part(u.email, '@', 1))
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

-- ============================================================
-- PARTNER REQUESTS
-- ============================================================

-- This let anyone with the public key list every pending invite token
drop policy if exists "requests_invite_select" on public.partner_requests;

-- The old constraint also limited people to one CANCELLED request ever
alter table public.partner_requests drop constraint if exists one_active_per_user;
create unique index if not exists one_pending_request_per_user
  on public.partner_requests (from_user) where status = 'pending';

-- Accepting marks the request and creates the album in one transaction.
-- Only the two public wrappers below can call this.
create or replace function private.accept_partner_request(request_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me        uuid := auth.uid();
  req       public.partner_requests;
  new_album uuid;
begin
  -- One acceptance at a time, so nobody can end up in two albums
  perform pg_advisory_xact_lock(hashtext('our_pages.accept_partner_request'));

  select * into req from public.partner_requests where id = request_id for update;

  if me is null
    or req.id is null
    or req.status <> 'pending'
    or req.expires_at <= now()
    or req.from_user = me
    or (req.to_user is not null and req.to_user <> me)
  then
    raise exception 'This invite is not valid';
  end if;

  if exists (
    select 1 from public.albums
    where member_a in (me, req.from_user) or member_b in (me, req.from_user)
  ) then
    raise exception 'One of you already has an album';
  end if;

  update public.partner_requests
    set status = 'accepted', to_user = me
    where id = req.id;

  insert into public.albums (member_a, member_b)
    values (req.from_user, me)
    returning id into new_album;

  return new_album;
end;
$$;

create or replace function public.accept_invite(token text)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select private.accept_partner_request(
    (select id from public.partner_requests where invite_token = token)
  );
$$;

create or replace function public.accept_request(request_id uuid)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select private.accept_partner_request(
    -- A link invite must be accepted with its token, never by id
    (select id from public.partner_requests
      where id = request_id and to_user = auth.uid())
  );
$$;

revoke execute on function private.accept_partner_request(uuid) from public, anon, authenticated;
revoke execute on function public.accept_invite(text)  from public, anon;
revoke execute on function public.accept_request(uuid) from public, anon;
grant  execute on function public.accept_invite(text)  to authenticated;
grant  execute on function public.accept_request(uuid) to authenticated;

-- Albums are only ever created by accepting an invite
drop policy if exists "albums_insert" on public.albums;

-- ============================================================
-- TABLE ACCESS: signed-out visitors get nothing
-- ============================================================
revoke all on
  public.profiles, public.partner_requests, public.albums, public.chapters,
  public.pages, public.memories, public.memory_notes, public.bin_items
from anon;

grant select, insert, update, delete on
  public.profiles, public.chapters, public.pages, public.memories, public.memory_notes
to authenticated;

-- Members can edit how the album looks, never who belongs to it
revoke all on public.albums from authenticated;
grant select on public.albums to authenticated;
grant update (title, cover_photo, cloth_colour) on public.albums to authenticated;

revoke all on public.partner_requests from authenticated;
grant select, insert on public.partner_requests to authenticated;
grant update (status) on public.partner_requests to authenticated;

-- Without this the view ignored Row Level Security
alter view public.bin_items set (security_invoker = on);

-- ============================================================
-- FUNCTIONS
-- ============================================================
alter function public.is_album_member(uuid) set search_path = '';
alter function public.purge_bin() set search_path = '';
revoke execute on function public.purge_bin() from public, anon, authenticated;

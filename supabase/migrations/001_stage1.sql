-- ============================================================
-- Our Pages — Stage 1 Migration
-- Run this in your Supabase SQL Editor
-- ============================================================

-- PROFILES
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  username      text unique not null,
  display_name  text not null,
  avatar_url    text,
  created_at    timestamptz default now()
);

-- PARTNER REQUESTS
do $$ begin
  create type request_status as enum ('pending', 'accepted', 'declined', 'cancelled');
exception when duplicate_object then null;
end $$;

create table if not exists public.partner_requests (
  id            uuid primary key default gen_random_uuid(),
  from_user     uuid not null references public.profiles(id) on delete cascade,
  to_user       uuid references public.profiles(id) on delete cascade,
  invite_token  text unique,
  status        request_status not null default 'pending',
  expires_at    timestamptz not null,
  created_at    timestamptz default now(),
  constraint one_active_per_user unique nulls not distinct (from_user, status)
);

-- ALBUMS
create table if not exists public.albums (
  id            uuid primary key default gen_random_uuid(),
  title         text not null default 'Our Pages',
  cover_photo   text,
  cloth_colour  text not null default '#6B4A64',
  member_a      uuid not null references public.profiles(id) on delete cascade,
  member_b      uuid not null references public.profiles(id) on delete cascade,
  created_at    timestamptz default now(),
  constraint different_members check (member_a <> member_b)
);

-- CHAPTERS
create table if not exists public.chapters (
  id            uuid primary key default gen_random_uuid(),
  album_id      uuid not null references public.albums(id) on delete cascade,
  title         text not null,
  position      int not null,
  deleted_at    timestamptz,
  created_at    timestamptz default now()
);

-- PAGES
do $$ begin
  create type page_layout as enum ('single', 'two', 'three', 'four');
exception when duplicate_object then null;
end $$;

create table if not exists public.pages (
  id            uuid primary key default gen_random_uuid(),
  chapter_id    uuid not null references public.chapters(id) on delete cascade,
  position      int not null,
  layout        page_layout not null default 'single',
  deleted_at    timestamptz,
  created_at    timestamptz default now()
);

-- MEMORIES
do $$ begin
  create type media_type as enum ('photo', 'video');
exception when duplicate_object then null;
end $$;

create table if not exists public.memories (
  id            uuid primary key default gen_random_uuid(),
  page_id       uuid not null references public.pages(id) on delete cascade,
  slot          int not null check (slot between 1 and 4),
  media_url     text,
  media_type    media_type,
  thumb_url     text,
  caption       text,
  story         text,
  memory_date   date,
  place         text,
  tilt          float not null default 0,
  deleted_at    timestamptz,
  created_at    timestamptz default now()
);

-- MEMORY NOTES
create table if not exists public.memory_notes (
  id            uuid primary key default gen_random_uuid(),
  memory_id     uuid not null references public.memories(id) on delete cascade,
  author_id     uuid not null references public.profiles(id) on delete cascade,
  note          text not null,
  created_at    timestamptz default now(),
  updated_at    timestamptz default now(),
  unique (memory_id, author_id)
);

-- ============================================================
-- INDEXES
-- ============================================================
create index if not exists idx_partner_requests_from on public.partner_requests(from_user);
create index if not exists idx_partner_requests_to   on public.partner_requests(to_user);
create index if not exists idx_partner_requests_token on public.partner_requests(invite_token);
create index if not exists idx_albums_member_a        on public.albums(member_a);
create index if not exists idx_albums_member_b        on public.albums(member_b);
create index if not exists idx_chapters_album         on public.chapters(album_id);
create index if not exists idx_pages_chapter          on public.pages(chapter_id);
create index if not exists idx_memories_page          on public.memories(page_id);
create index if not exists idx_memories_date          on public.memories(memory_date);
create index if not exists idx_memory_notes_memory    on public.memory_notes(memory_id);

-- ============================================================
-- HELPER FUNCTION: is the current user a member of an album?
-- ============================================================
create or replace function public.is_album_member(album_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.albums
    where id = album_id
      and (member_a = auth.uid() or member_b = auth.uid())
  );
$$;

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

alter table public.profiles          enable row level security;
alter table public.partner_requests  enable row level security;
alter table public.albums            enable row level security;
alter table public.chapters          enable row level security;
alter table public.pages             enable row level security;
alter table public.memories          enable row level security;
alter table public.memory_notes      enable row level security;

-- PROFILES: anyone authenticated can read (needed for username search); only owner can write
create policy "profiles_select" on public.profiles for select to authenticated using (true);
create policy "profiles_insert" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "profiles_update" on public.profiles for update to authenticated using (id = auth.uid());

-- PARTNER REQUESTS: only the two parties involved
create policy "requests_select" on public.partner_requests for select to authenticated
  using (from_user = auth.uid() or to_user = auth.uid());
create policy "requests_insert" on public.partner_requests for insert to authenticated
  with check (from_user = auth.uid());
create policy "requests_update" on public.partner_requests for update to authenticated
  using (from_user = auth.uid() or to_user = auth.uid());

-- Invite token lookup: allow unauthenticated read of a single token row (for the invite page)
create policy "requests_invite_select" on public.partner_requests for select to anon
  using (invite_token is not null and status = 'pending' and expires_at > now());

-- ALBUMS: only members
create policy "albums_select" on public.albums for select to authenticated
  using (member_a = auth.uid() or member_b = auth.uid());
create policy "albums_insert" on public.albums for insert to authenticated
  with check (member_a = auth.uid() or member_b = auth.uid());
create policy "albums_update" on public.albums for update to authenticated
  using (member_a = auth.uid() or member_b = auth.uid());

-- CHAPTERS: only album members
create policy "chapters_all" on public.chapters for all to authenticated
  using (public.is_album_member(album_id))
  with check (public.is_album_member(album_id));

-- PAGES: only album members (via chapter → album)
create policy "pages_all" on public.pages for all to authenticated
  using (
    exists (
      select 1 from public.chapters c
      where c.id = chapter_id and public.is_album_member(c.album_id)
    )
  )
  with check (
    exists (
      select 1 from public.chapters c
      where c.id = chapter_id and public.is_album_member(c.album_id)
    )
  );

-- MEMORIES: only album members (via page → chapter → album)
create policy "memories_all" on public.memories for all to authenticated
  using (
    exists (
      select 1 from public.pages p
      join public.chapters c on c.id = p.chapter_id
      where p.id = page_id and public.is_album_member(c.album_id)
    )
  )
  with check (
    exists (
      select 1 from public.pages p
      join public.chapters c on c.id = p.chapter_id
      where p.id = page_id and public.is_album_member(c.album_id)
    )
  );

-- MEMORY NOTES: only album members
create policy "notes_all" on public.memory_notes for all to authenticated
  using (
    exists (
      select 1 from public.memories m
      join public.pages p on p.id = m.page_id
      join public.chapters c on c.id = p.chapter_id
      where m.id = memory_id and public.is_album_member(c.album_id)
    )
  )
  with check (
    author_id = auth.uid() and
    exists (
      select 1 from public.memories m
      join public.pages p on p.id = m.page_id
      join public.chapters c on c.id = p.chapter_id
      where m.id = memory_id and public.is_album_member(c.album_id)
    )
  );

-- ============================================================
-- STORAGE BUCKETS (run separately in Supabase dashboard or via CLI)
-- ============================================================
-- insert into storage.buckets (id, name, public) values ('originals', 'originals', false);
-- insert into storage.buckets (id, name, public) values ('thumbs', 'thumbs', false);
-- insert into storage.buckets (id, name, public) values ('avatars', 'avatars', false);
--
-- Storage RLS (add in Supabase dashboard → Storage → Policies):
-- originals: SELECT/INSERT/DELETE where auth.uid() is album member (use is_album_member)
-- thumbs:    same
-- avatars:   SELECT all authenticated; INSERT/UPDATE where auth.uid() = owner

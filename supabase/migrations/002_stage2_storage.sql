-- ============================================================
-- Our Pages — Stage 2 Migration
-- Storage bucket policies
-- Run this in Supabase SQL Editor AFTER 001_stage1.sql
-- ============================================================

-- Create buckets (skip if already created via dashboard)
insert into storage.buckets (id, name, public)
values
  ('originals', 'originals', false),
  ('thumbs',    'thumbs',    false),
  ('avatars',   'avatars',   false)
on conflict (id) do nothing;

-- ============================================================
-- Drop existing policies before recreating
-- ============================================================
drop policy if exists "originals_select" on storage.objects;
drop policy if exists "originals_insert" on storage.objects;
drop policy if exists "originals_delete" on storage.objects;
drop policy if exists "thumbs_select"    on storage.objects;
drop policy if exists "thumbs_insert"    on storage.objects;
drop policy if exists "thumbs_delete"    on storage.objects;
drop policy if exists "avatars_select"   on storage.objects;
drop policy if exists "avatars_insert"   on storage.objects;
drop policy if exists "avatars_update"   on storage.objects;

-- ============================================================
-- ORIGINALS bucket policies
-- ============================================================

create policy "originals_select" on storage.objects for select to authenticated
  using (
    bucket_id = 'originals' and
    public.is_album_member((storage.foldername(name))[1]::uuid)
  );

create policy "originals_insert" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'originals' and
    public.is_album_member((storage.foldername(name))[1]::uuid)
  );

create policy "originals_delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'originals' and
    public.is_album_member((storage.foldername(name))[1]::uuid)
  );

-- ============================================================
-- THUMBS bucket policies
-- ============================================================

create policy "thumbs_select" on storage.objects for select to authenticated
  using (
    bucket_id = 'thumbs' and
    public.is_album_member((storage.foldername(name))[1]::uuid)
  );

create policy "thumbs_insert" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'thumbs' and
    public.is_album_member((storage.foldername(name))[1]::uuid)
  );

create policy "thumbs_delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'thumbs' and
    public.is_album_member((storage.foldername(name))[1]::uuid)
  );

-- ============================================================
-- AVATARS bucket policies
-- ============================================================

create policy "avatars_select" on storage.objects for select to authenticated
  using (bucket_id = 'avatars');

create policy "avatars_insert" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars' and
    auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "avatars_update" on storage.objects for update to authenticated
  using (
    bucket_id = 'avatars' and
    auth.uid()::text = (storage.foldername(name))[1]
  );

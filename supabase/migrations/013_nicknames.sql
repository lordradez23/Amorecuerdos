-- ============================================================
-- Nicknames: each person chooses the name the other goes by
-- ============================================================

-- Replaces the partner's display name, so it also reaches notifications,
-- notes and letters. Left empty, it goes back to the name they signed up with.
create function public.name_partner(nickname text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if length(trim(nickname)) > 40 then
    raise exception 'A nickname can have up to 40 characters.';
  end if;

  update public.profiles p
     set display_name = coalesce(
       nullif(trim(nickname), ''),
       (select nullif(trim(u.raw_user_meta_data ->> 'display_name'), '') from auth.users u where u.id = p.id),
       p.username)
    from public.albums a
   where auth.uid() in (a.member_a, a.member_b)
     and p.id in (a.member_a, a.member_b)
     and p.id <> auth.uid();
end;
$$;

revoke execute on function public.name_partner(text) from public, anon;
grant  execute on function public.name_partner(text) to authenticated;

-- So a new name shows on the other phone straight away
alter publication supabase_realtime add table public.profiles;

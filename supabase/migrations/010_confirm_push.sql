-- A notification to yourself, sent when you turn notifications on. It takes
-- the same route as the real ones, so seeing it proves that they get through.
create function public.confirm_push()
returns uuid
language sql
security definer
set search_path = ''
as $$
  select private.add_push_job(auth.uid(), 'Notifications are on', 'You''ll hear here when there are new photos.', '/')
   where auth.uid() is not null;
$$;

revoke execute on function public.confirm_push() from public, anon;
grant execute on function public.confirm_push() to authenticated;

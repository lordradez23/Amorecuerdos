-- ============================================================
-- Phone notifications: new photos, and a morning On This Day reminder
--
-- The database decides who hears about what and leaves a one-time job.
-- /api/push collects the job by its id and sends it, so neither side
-- needs to know a secret of the other's.
-- ============================================================

create extension if not exists pg_net  with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

-- One row per phone or browser that turned notifications on
create table private.push_subscriptions (
  endpoint    text primary key check (endpoint like 'https://%' and length(endpoint) < 1000),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  p256dh      text not null check (length(p256dh) < 200),
  auth        text not null check (length(auth) < 100),
  time_zone   text not null,
  updated_at  timestamptz not null default now()
);
create index push_subscriptions_user on private.push_subscriptions (user_id);

create table private.push_jobs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  title       text not null,
  body        text not null,
  url         text not null,
  created_at  timestamptz not null default now()
);
create index push_jobs_user on private.push_jobs (user_id);

alter table private.push_subscriptions enable row level security;
alter table private.push_jobs          enable row level security;
revoke all on private.push_subscriptions, private.push_jobs from public, anon, authenticated;

-- ---- Turning notifications on and off ----

create function public.save_push_subscription(endpoint text, p256dh text, auth text, time_zone text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  -- A phone belongs to whoever used it last
  insert into private.push_subscriptions as s (endpoint, user_id, p256dh, auth, time_zone)
  values (
    save_push_subscription.endpoint, auth.uid(), save_push_subscription.p256dh, save_push_subscription.auth,
    coalesce((select name from pg_catalog.pg_timezone_names where name = save_push_subscription.time_zone), 'UTC')
  )
  on conflict on constraint push_subscriptions_pkey do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
        time_zone = excluded.time_zone, updated_at = now();
end;
$$;

-- Knowing the endpoint is enough: only that phone and the push service do.
-- /api/push uses this too, for phones that no longer exist.
create function public.remove_push_subscription(endpoint text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.push_subscriptions s where s.endpoint = remove_push_subscription.endpoint;
$$;

-- ---- Sending ----

create function private.add_push_job(to_user uuid, title text, body text, url text)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  job uuid;
begin
  delete from private.push_jobs where created_at < now() - interval '10 minutes';
  if not exists (select 1 from private.push_subscriptions where user_id = to_user) then
    return null;
  end if;
  insert into private.push_jobs (user_id, title, body, url)
  values (to_user, add_push_job.title, add_push_job.body, add_push_job.url)
  returning id into job;
  return job;
end;
$$;

-- Hands over a job once, with the phones to send it to
create function public.take_push_job(job uuid)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  with taken as (
    delete from private.push_jobs
     where id = job and created_at > now() - interval '10 minutes'
    returning user_id, title, body, url
  )
  select jsonb_build_object(
    'title', t.title, 'body', t.body, 'url', t.url,
    'subscriptions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'endpoint', s.endpoint, 'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth))), '[]')
      from private.push_subscriptions s where s.user_id = t.user_id)
  ) from taken t;
$$;

-- Leaves a job telling the caller's partner about new photos. Null if there
-- is no partner, or they have notifications off.
create function public.notify_partner(photo_count int)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  partner uuid;
  sender  text;
begin
  select case when a.member_a = auth.uid() then a.member_b else a.member_a end, p.display_name
    into partner, sender
    from public.albums a
    join public.profiles p on p.id = auth.uid()
   where a.member_a = auth.uid() or a.member_b = auth.uid();
  if partner is null or photo_count < 1 then return null; end if;

  return private.add_push_job(
    partner,
    sender || ' added ' || case when photo_count = 1 then 'a memory' else photo_count || ' memories' end,
    'Open the album to see what''s new.',
    '/'
  );
end;
$$;

-- Runs every hour, for the people whose clock says 8 in the morning
create function private.send_on_this_day()
returns int
language plpgsql
set search_path = ''
as $$
declare
  person record;
  job    uuid;
  sent   int := 0;
begin
  for person in
    with zones as (
      -- Someone's latest phone decides their time zone
      select distinct on (user_id) user_id, now() at time zone time_zone as local_time
        from private.push_subscriptions
       order by user_id, updated_at desc
    )
    select z.user_id, count(*) as memories
      from zones z
      join public.albums a   on z.user_id in (a.member_a, a.member_b)
      join public.chapters c on c.album_id = a.id   and c.deleted_at is null
      join public.pages p    on p.chapter_id = c.id and p.deleted_at is null
      join public.memories m on m.page_id = p.id    and m.deleted_at is null and m.media_url is not null
     where extract(hour from z.local_time) = 8
       and to_char(m.memory_date, 'MM-DD') = to_char(z.local_time, 'MM-DD')
       and extract(year from m.memory_date) < extract(year from z.local_time)
     group by z.user_id
  loop
    job := private.add_push_job(
      person.user_id,
      'On this day',
      case when person.memories = 1 then 'You have a memory from a past year.'
           else 'You have ' || person.memories || ' memories from past years.' end,
      '/#on-this-day'
    );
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

revoke execute on function
  public.save_push_subscription(text, text, text, text), public.remove_push_subscription(text),
  public.take_push_job(uuid), public.notify_partner(int),
  private.add_push_job(uuid, text, text, text), private.send_on_this_day()
from public, anon, authenticated;
grant execute on function public.save_push_subscription(text, text, text, text), public.notify_partner(int) to authenticated;
grant execute on function public.remove_push_subscription(text), public.take_push_job(uuid) to anon, authenticated;

select cron.schedule('on-this-day', '0 * * * *', 'select private.send_on_this_day()');

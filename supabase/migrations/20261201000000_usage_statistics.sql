-- Usage statistics for the admin dashboard (/admin/statistics).
-- Each chef gets a monthly allowance of free kitchen hours. Hours used past
-- that allowance in the same month are rental (paid) hours.
--
-- Rules shared by every function below:
--   * "used" means an approved booking that has already ended
--   * months are calendar months in Oakland's time zone, and a booking belongs
--     to the month it starts in
--   * p_from and p_to are first-of-month dates; p_to is exclusive
--   * the allowance is the chef's current one, applied to every month returned

-- 1. Per-chef monthly allowance. Starts at 0 so nothing is counted as free
-- until staff set a real number. Browser roles already cannot write
-- public.users, so only server code using the secret key can change it.
alter table public.users
  add column if not exists monthly_free_hours numeric(6, 2) not null default 0
  constraint users_monthly_free_hours_check check (monthly_free_hours between 0 and 744);
comment on column public.users.monthly_free_hours
  is 'Free kitchen hours this chef gets each calendar month; hours past it are rental (paid).';

-- 2. Every statistics query filters approved bookings by start time.
create index if not exists booking_event_status_start_idx
  on public.booking_event (approval_status, start_time);

-- 3. Shared guard: staff only, and whole months in a bounded range.
-- is_admin is server-managed and never read from user metadata.
create or replace function public.check_usage_statistics_access(p_from date, p_to date)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.users u where u.userid = auth.uid() and u.is_admin
  ) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or not isfinite(p_from) or not isfinite(p_to)
     or p_from <> date_trunc('month', p_from)::date
     or p_to <> date_trunc('month', p_to)::date
     or p_to <= p_from or p_to > (p_from + interval '36 months') then
    raise exception 'Invalid month range' using errcode = '22023';
  end if;
end $$;
revoke all on function public.check_usage_statistics_access(date, date)
  from public, anon, authenticated;

-- 4. One row per chef per month: the Top Chefs list and a chef's own page.
-- A booking counts once however many amenities it reserves.
create or replace function public.get_monthly_usage_by_chef(p_from date, p_to date)
returns table (
  month date, chef_id uuid, chef_name text, sessions bigint,
  total_hours numeric, free_hours numeric, rental_hours numeric
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.check_usage_statistics_access(p_from, p_to);
  return query
  with used as (
    select
      date_trunc('month', b.start_time at time zone 'America/Los_Angeles')::date as used_month,
      b."user" as owner_id,
      count(*) as session_count,
      round(sum(extract(epoch from (b.end_time - b.start_time)) / 3600.0), 2) as hours
    from public.booking_event b
    where b.approval_status = 'approved'
      and b.end_time <= current_timestamp
      and b.start_time >= (p_from::timestamp at time zone 'America/Los_Angeles')
      and b.start_time < (p_to::timestamp at time zone 'America/Los_Angeles')
    group by 1, 2
  )
  select s.used_month, s.owner_id, u.name::text, s.session_count, s.hours,
         least(s.hours, u.monthly_free_hours),
         greatest(s.hours - u.monthly_free_hours, 0)
  from used s join public.users u on u.userid = s.owner_id
  order by s.used_month, u.name, s.owner_id;
end $$;

-- 5. One row per month for the overview, including months with no usage so
-- charts do not have gaps.
create or replace function public.get_monthly_usage(p_from date, p_to date)
returns table (
  month date, chefs_used bigint,
  total_hours numeric, free_hours numeric, rental_hours numeric
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.check_usage_statistics_access(p_from, p_to);
  return query
  select m.month_start::date, count(c.chef_id),
         coalesce(sum(c.total_hours), 0), coalesce(sum(c.free_hours), 0),
         coalesce(sum(c.rental_hours), 0)
  from generate_series(p_from::timestamp, p_to::timestamp - interval '1 month',
                       interval '1 month') as m(month_start)
  left join public.get_monthly_usage_by_chef(p_from, p_to) c
    on c.month = m.month_start::date
  group by m.month_start order by m.month_start;
end $$;

-- 6. Hours each amenity was in use across the range, for "Hours by amenity".
-- A booking counts its full length toward every amenity it reserved, so these
-- can add up to more than total hours. p_chef narrows it to one chef.
create or replace function public.get_usage_by_amenity(
  p_from date, p_to date, p_chef uuid default null
)
returns table (amenity text, hours numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.check_usage_statistics_access(p_from, p_to);
  return query
  select a.amenity,
         round(sum(extract(epoch from (b.end_time - b.start_time)) / 3600.0), 2)
  from public.booking_event b cross join lateral unnest(b.amenities) as a(amenity)
  where b.approval_status = 'approved'
    and b.end_time <= current_timestamp
    and b.start_time >= (p_from::timestamp at time zone 'America/Los_Angeles')
    and b.start_time < (p_to::timestamp at time zone 'America/Los_Angeles')
    and (p_chef is null or b."user" = p_chef)
  group by a.amenity order by 2 desc, a.amenity;
end $$;

-- 7. One chef's used bookings in the range, newest first, for the "Sessions"
-- list. These are the same bookings the hours above are counted from.
create or replace function public.get_chef_sessions(p_chef uuid, p_from date, p_to date)
returns table (
  id uuid, title text, amenities text[],
  start_time timestamptz, end_time timestamptz,
  num_people bigint, approval_status text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.check_usage_statistics_access(p_from, p_to);
  return query
  select b.id::uuid, b.title::text, b.amenities::text[], b.start_time, b.end_time,
         b.num_people::bigint, b.approval_status::text
  from public.booking_event b
  where b."user" = p_chef
    and b.approval_status = 'approved'
    and b.end_time <= current_timestamp
    and b.start_time >= (p_from::timestamp at time zone 'America/Los_Angeles')
    and b.start_time < (p_to::timestamp at time zone 'America/Los_Angeles')
  order by b.start_time desc, b.id;
end $$;

revoke all on function public.get_monthly_usage_by_chef(date, date) from public, anon;
revoke all on function public.get_monthly_usage(date, date) from public, anon;
revoke all on function public.get_usage_by_amenity(date, date, uuid) from public, anon;
revoke all on function public.get_chef_sessions(uuid, date, date) from public, anon;
grant execute on function public.get_monthly_usage_by_chef(date, date) to authenticated;
grant execute on function public.get_monthly_usage(date, date) to authenticated;
grant execute on function public.get_usage_by_amenity(date, date, uuid) to authenticated;
grant execute on function public.get_chef_sessions(uuid, date, date) to authenticated;
comment on function public.get_monthly_usage(date, date)
  is 'Admin-only monthly totals: chefs used, total, free, and rental hours.';
comment on function public.get_monthly_usage_by_chef(date, date)
  is 'Admin-only monthly sessions and hours per chef, split into free and rental.';
comment on function public.get_usage_by_amenity(date, date, uuid)
  is 'Admin-only hours each amenity was in use, optionally for one chef.';
comment on function public.get_chef_sessions(uuid, date, date)
  is 'Admin-only list of one chef''s used bookings.';
notify pgrst, 'reload schema';

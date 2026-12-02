-- Lets a chef read their own usage statistics (/chef/statistics).
-- 20261201000000_usage_statistics.sql made every statistics function
-- admin-only. Here the three per-chef reads also accept a signed-in chef asking
-- for their own id (p_chef = auth.uid()). Everything across chefs stays
-- admin-only, and the counting rules are unchanged, so a chef sees the same
-- numbers staff see for them.

-- 1. Shared guard, now with the chef being asked about. Passes for admins, and
-- for a signed-in user whose own id is p_chef. A null p_chef means "every
-- chef", which only admins may ask for.
drop function public.check_usage_statistics_access(date, date);
create function public.check_usage_statistics_access(
  p_from date, p_to date, p_chef uuid default null
)
returns void language plpgsql stable security definer set search_path = '' as $$
declare
  v_own boolean := auth.uid() is not null and p_chef is not null
                   and p_chef = auth.uid();
begin
  if not v_own and not exists (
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
revoke all on function public.check_usage_statistics_access(date, date, uuid)
  from public, anon, authenticated;

-- 2. Monthly sessions and hours per chef. p_chef narrows it to one chef, the
-- same way get_usage_by_amenity already does. get_monthly_usage still calls
-- this with two arguments, so the overview stays admin-only.
drop function public.get_monthly_usage_by_chef(date, date);
create function public.get_monthly_usage_by_chef(
  p_from date, p_to date, p_chef uuid default null
)
returns table (
  month date, chef_id uuid, chef_name text, sessions bigint,
  total_hours numeric, free_hours numeric, rental_hours numeric
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.check_usage_statistics_access(p_from, p_to, p_chef);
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
      and (p_chef is null or b."user" = p_chef)
    group by 1, 2
  )
  select s.used_month, s.owner_id, u.name::text, s.session_count, s.hours,
         least(s.hours, u.monthly_free_hours),
         greatest(s.hours - u.monthly_free_hours, 0)
  from used s join public.users u on u.userid = s.owner_id
  order by s.used_month, u.name, s.owner_id;
end $$;

-- 3. Same bodies as before; only the guard now gets p_chef.
create or replace function public.get_usage_by_amenity(
  p_from date, p_to date, p_chef uuid default null
)
returns table (amenity text, hours numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.check_usage_statistics_access(p_from, p_to, p_chef);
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

create or replace function public.get_chef_sessions(p_chef uuid, p_from date, p_to date)
returns table (
  id uuid, title text, amenities text[],
  start_time timestamptz, end_time timestamptz,
  num_people bigint, approval_status text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.check_usage_statistics_access(p_from, p_to, p_chef);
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

-- 4. The new signature needs its own grants; the other two keep theirs.
revoke all on function public.get_monthly_usage_by_chef(date, date, uuid) from public, anon;
grant execute on function public.get_monthly_usage_by_chef(date, date, uuid) to authenticated;
comment on function public.get_monthly_usage_by_chef(date, date, uuid)
  is 'Monthly sessions and hours per chef, split into free and rental. Admins, or a chef for their own id.';
comment on function public.get_usage_by_amenity(date, date, uuid)
  is 'Hours each amenity was in use. Admins, or a chef for their own id.';
comment on function public.get_chef_sessions(uuid, date, date)
  is 'One chef''s used bookings. Admins, or that chef.';
notify pgrst, 'reload schema';

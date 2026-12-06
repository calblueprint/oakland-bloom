-- Admins approve or deny pending reservation requests from /admin/reservations.
-- Chefs and the app still have no direct write access to booking_event (see
-- 20261108000000_booking_requests.sql), so this is the checked operation for it.
-- The validate_booking_request trigger still runs on the update, so approving
-- a request that overlaps an approved booking fails with 23P01.
create or replace function public.set_admin_reservation_status(
  p_id uuid, p_status text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  existing public.booking_event;
begin
  -- hold a shared row lock so an admin role change can't race this write
  perform 1 from public.users
    where userid = auth.uid() and is_admin
    for share;
  if not found then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_id is null or p_status is null or p_status not in ('approved', 'denied') then
    raise exception 'Invalid reservation status' using errcode = '22023';
  end if;

  -- the same lock as every other booking write
  perform pg_advisory_xact_lock(180001);
  select * into existing from public.booking_event where id = p_id for update;
  if not found then
    raise exception 'Reservation not found' using errcode = 'P0002';
  end if;
  if existing.approval_status = p_status then
    return p_id; -- retrying a decision that already went through is fine
  end if;
  if existing.approval_status <> 'pending' then
    raise exception 'Only pending reservations can be approved or denied'
      using errcode = '55000';
  end if;
  if existing.end_time <= clock_timestamp() then
    raise exception 'This reservation has already ended' using errcode = '22023';
  end if;

  update public.booking_event set approval_status = p_status where id = p_id;
  return p_id;
end $$;
revoke all on function public.set_admin_reservation_status(uuid, text)
  from public, anon;
grant execute on function public.set_admin_reservation_status(uuid, text)
  to authenticated;

-- Admin mutations use the same lock and conflict trigger as chef bookings.
create or replace function public.manage_admin_reservation(
  p_id uuid, p_expected jsonb, p_changes jsonb default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  existing public.booking_event;
  expected public.booking_event;
  changes public.booking_event;
begin
  -- Hold a shared row lock so an admin role change cannot race this write.
  perform 1 from public.users
    where userid = auth.uid() and is_admin
    for share;
  if not found then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(180001);
  select * into existing from public.booking_event where id = p_id for update;
  if not found then
    raise exception 'Reservation not found' using errcode = 'P0002';
  end if;
  if p_changes is null and existing.approval_status = 'cancelled' then
    return p_id;
  end if;
  if existing.approval_status not in ('pending', 'approved')
     or existing.start_time <= clock_timestamp() then
    raise exception 'Only future pending or approved reservations can be changed'
      using errcode = '22023';
  end if;

  if p_changes is not null then
    changes := jsonb_populate_record(null::public.booking_event, p_changes);
    if changes.title is null or length(btrim(changes.title)) not between 1 and 120
       or changes.amenities is null or cardinality(changes.amenities) not between 1 and 3
       or array_position(changes.amenities, null) is not null
       or not (changes.amenities <@ array['bar_prep_table', 'salad_bar_table', 'oven']::text[])
       or changes.num_people is null or changes.num_people < 1
       or changes.additional_contacts is null or cardinality(changes.additional_contacts) > 10
       or array_position(changes.additional_contacts, null) is not null
       or changes.start_time is null or changes.end_time is null
       or not isfinite(changes.start_time) or not isfinite(changes.end_time)
       or changes.start_time <= clock_timestamp() or changes.end_time <= changes.start_time
       or changes.end_time - changes.start_time > interval '42 days' then
      raise exception 'Choose valid reservation details and a future time range' using errcode = '22023';
    end if;
    changes.title := btrim(changes.title);
    changes.amenities := array(select distinct a from unnest(changes.amenities) a order by a);
    changes.additional_contacts := array(
      select distinct lower(btrim(email)) from unnest(changes.additional_contacts) email order by 1
    );
    -- Retrying the same save after a lost response is harmless.
    if (existing.title, existing.start_time, existing.end_time, existing.amenities,
        existing.num_people, existing.additional_contacts)
       is not distinct from
       (changes.title, changes.start_time, changes.end_time, changes.amenities,
        changes.num_people, changes.additional_contacts) then
      return p_id;
    end if;
  end if;

  expected := jsonb_populate_record(null::public.booking_event, p_expected);
  if (existing.title, existing.start_time, existing.end_time, existing.amenities,
      existing.num_people, existing.additional_contacts, existing.approval_status)
     is distinct from
     (expected.title, expected.start_time, expected.end_time, expected.amenities,
      expected.num_people, expected.additional_contacts, expected.approval_status) then
    raise exception 'Reservation changed since it was opened' using errcode = '55000';
  end if;

  if p_changes is null then
    update public.booking_event set approval_status = 'cancelled' where id = p_id;
  else
    -- Table constraints and validate_booking_request enforce valid booking
    -- fields, normalize amenities, and reject overlaps with approved bookings.
    update public.booking_event set
      title = changes.title,
      start_time = changes.start_time,
      end_time = changes.end_time,
      amenities = changes.amenities,
      num_people = changes.num_people,
      additional_contacts = changes.additional_contacts
    where id = p_id;
  end if;
  return p_id;
end $$;

revoke all on function public.manage_admin_reservation(uuid, jsonb, jsonb)
  from public, anon;
grant execute on function public.manage_admin_reservation(uuid, jsonb, jsonb)
  to authenticated;

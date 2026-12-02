create or replace function public.save_booking_request(
  p_id uuid, p_title text, p_amenities text[], p_start timestamptz,
  p_end timestamptz, p_num_people integer, p_additional_contacts text[], p_chef uuid
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := auth.uid();
  owner_id uuid := coalesce(p_chef, actor_id);
  existing public.booking_event;
  chosen text[];
  contacts text[];
begin
  perform 1 from public.users
    where userid = actor_id and (is_admin or (p_chef is null and is_approved))
    for share;
  if not found then
    raise exception 'Booking access required' using errcode = '42501';
  end if;
  if p_chef is not null then
    perform 1 from public.users where userid = p_chef and is_approved and not is_admin for share;
    if not found then
      raise exception 'Choose an approved chef' using errcode = '42501';
    end if;
  end if;
  if p_id is null or p_title is null or length(btrim(p_title)) not between 1 and 120
     or p_amenities is null or cardinality(p_amenities) not between 1 and 3
     or array_position(p_amenities, null) is not null
     or not (p_amenities <@ array['bar_prep_table', 'salad_bar_table', 'oven']::text[])
     or p_num_people is null or p_num_people < 1
     or p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end)
     or p_end <= p_start or p_end - p_start > interval '42 days'
     or p_additional_contacts is null or cardinality(p_additional_contacts) > 10
     or array_position(p_additional_contacts, null) is not null then
    raise exception 'Invalid reservation details' using errcode = '22023';
  end if;
  chosen := array(select distinct a from unnest(p_amenities) a order by a);
  contacts := array(select distinct lower(btrim(e)) from unnest(p_additional_contacts) e order by 1);
  perform pg_advisory_xact_lock(180001);
  select * into existing from public.booking_event where id = p_id;
  if found then
    if existing."user" = owner_id and existing.title = btrim(p_title)
       and existing.amenities = chosen and existing.start_time = p_start
       and existing.end_time = p_end and existing.num_people = p_num_people
       and existing.additional_contacts = contacts then
      return existing.id; -- Retrying the same submission never creates a duplicate.
    end if;
    raise exception 'Request identifier already used' using errcode = '22023';
  end if;
  if p_start <= clock_timestamp() then
    raise exception 'Choose a future start time' using errcode = '22023';
  end if;
  insert into public.booking_event
    (id, title, amenities, amenity, "user", start_time, end_time, num_people,
     additional_contacts, has_conflicts, approval_status)
  values (p_id, btrim(p_title), chosen, chosen[1], owner_id, p_start, p_end,
          p_num_people, contacts, '{}', case when p_chef is null then 'pending' else 'approved' end);
  return p_id;
end $$;
revoke all on function public.save_booking_request(uuid, text, text[], timestamptz, timestamptz, integer, text[], uuid) from public, anon;
grant execute on function public.save_booking_request(uuid, text, text[], timestamptz, timestamptz, integer, text[], uuid) to authenticated;


create or replace function public.create_booking_request(
  p_id uuid, p_title text, p_amenities text[], p_start timestamptz,
  p_end timestamptz, p_num_people integer, p_additional_contacts text[]
) returns uuid language sql security invoker set search_path = '' as $$
  select public.save_booking_request(
    p_id, p_title, p_amenities, p_start, p_end, p_num_people, p_additional_contacts, null
  );
$$;

-- Admin mutations use the same lock and conflict trigger as chef bookings.
create or replace function public.write_admin_reservation(
  p_id uuid, p_expected jsonb, p_changes jsonb, p_operation text, p_chef uuid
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

  if p_operation is null or p_operation not in ('edit', 'approve', 'cancel')
     or ((p_operation = 'edit') is distinct from (p_changes is not null))
     or (p_chef is not null and p_operation <> 'edit') then
    raise exception 'Invalid operation' using errcode = '22023';
  end if;
  if p_chef is not null then
    perform 1 from public.users where userid = p_chef and is_approved and not is_admin for share;
    if not found then
      raise exception 'Choose an approved chef' using errcode = '42501';
    end if;
  end if;

  perform pg_advisory_xact_lock(180001);
  select * into existing from public.booking_event where id = p_id for update;
  if not found then
    raise exception 'Reservation not found' using errcode = 'P0002';
  end if;
  if p_operation = 'cancel' and existing.approval_status = 'cancelled' then
    return p_id;
  end if;
  if existing.approval_status not in ('pending', 'approved')
     or existing.start_time <= clock_timestamp() then
    raise exception 'Only future pending or approved reservations can be changed'
      using errcode = '22023';
  end if;

  expected := jsonb_populate_record(null::public.booking_event, p_expected);
  if p_operation = 'approve' and expected.approval_status is distinct from 'pending' then
    raise exception 'Only pending reservations can be approved' using errcode = '55000';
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
    if coalesce(p_chef, expected."user", existing."user") = existing."user"
       and existing.approval_status is not distinct from expected.approval_status
       and (existing.title, existing.start_time, existing.end_time, existing.amenities,
        existing.num_people, existing.additional_contacts)
       is not distinct from
       (changes.title, changes.start_time, changes.end_time, changes.amenities,
        changes.num_people, changes.additional_contacts) then
      return p_id;
    end if;
  end if;

  if (expected."user" is not null and existing."user" is distinct from expected."user")
     or (existing.title, existing.start_time, existing.end_time, existing.amenities,
      existing.num_people, existing.additional_contacts)
     is distinct from
     (expected.title, expected.start_time, expected.end_time, expected.amenities,
      expected.num_people, expected.additional_contacts)
     or (existing.approval_status is distinct from expected.approval_status
         and not (p_operation = 'approve' and existing.approval_status = 'approved')) then
    raise exception 'Reservation changed since it was opened' using errcode = '55000';
  end if;

  if p_operation = 'approve' and existing.approval_status = 'approved' then
    return p_id;
  end if;
  if p_operation <> 'edit' then
    update public.booking_event
      set approval_status = case when p_operation = 'approve' then 'approved' else 'cancelled' end
      where id = p_id;
  else
    -- Table constraints and validate_booking_request enforce valid booking
    -- fields, normalize amenities, and reject overlaps with approved bookings.
    update public.booking_event set
      "user" = coalesce(p_chef, existing."user"),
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

revoke all on function public.write_admin_reservation(uuid, jsonb, jsonb, text, uuid)
  from public, anon;
grant execute on function public.write_admin_reservation(uuid, jsonb, jsonb, text, uuid)
  to authenticated;

create or replace function public.manage_admin_reservation(
  p_id uuid, p_expected jsonb, p_changes jsonb default null
) returns uuid language sql security invoker set search_path = '' as $$
  select public.write_admin_reservation(
    p_id, p_expected, p_changes,
    case when p_changes is null then 'cancel' else 'edit' end, null
  );
$$;

notify pgrst, 'reload schema';

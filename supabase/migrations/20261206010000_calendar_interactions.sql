-- Calendar writes use kitchen-local half hours and the weekly supply.
create function public.check_calendar_slot(p_start timestamptz,p_end timestamptz,p_resources text[],p_owner uuid,p_admin boolean,p_edit uuid)
returns void language plpgsql set search_path = '' as $$
declare
  starts timestamp := p_start at time zone 'America/Los_Angeles';
  ends timestamp := p_end at time zone 'America/Los_Angeles';
  slot timestamp;
  day_index integer := extract(isodow from starts)::integer-1;
  supply integer[][] := array[[0, 0, 1, 1, 1, 2, 2, 3, 3, 2, 2, 1, 1, 1, 1, 0, 0, 0], [2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 2, 2, 2, 0, 0, 0], [1, 1, 1, 2, 2, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 1], [3, 3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0], [1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 0, 0, 0], [0, 3, 3, 3, 3, 3, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0], [1, 1, 3, 3, 3, 3, 3, 3, 3, 3, 2, 2, 2, 2, 0, 0, 0, 0]];
  resource text;
  resource_index integer;
begin
  if starts::date <> ends::date or starts::time < time '09:00' or ends::time > time '18:00'
    or ends<=starts or mod(extract(epoch from starts),1800)<>0 or mod(extract(epoch from ends),1800)<>0 then
    raise exception 'Choose half-hour slots between 9 am and 6 pm' using errcode='22023';
  end if;
  for slot in select generate_series(starts,ends-interval '30 minutes',interval '30 minutes') loop
    foreach resource in array p_resources loop
      resource_index := array_position(array['bar_prep_table','salad_bar_table','oven'],resource)-1;
      if mod(resource_index-mod(day_index,3)+3,3)>=supply[day_index+1][1+(extract(epoch from (slot::time-time '09:00'))/1800)::integer]
        and not exists(select 1 from public.booking_event b where b.id=p_edit and resource=any(b.amenities)
          and b.start_time <= (slot at time zone 'America/Los_Angeles') and b.end_time > (slot at time zone 'America/Los_Angeles')) then
        raise exception 'Equipment unavailable' using errcode='23P01';
      end if;
    end loop;
  end loop;
  if exists(select 1 from public.booking_event b where b.id is distinct from p_edit and b.amenities && p_resources
    and b.start_time<p_end and b.end_time>p_start and (b.approval_status='approved' or
    (b.approval_status='pending' and (p_admin or b."user"=p_owner)))) then
    raise exception 'Equipment occupied' using errcode='23P01';
  end if;
end $$;
revoke all on function public.check_calendar_slot(timestamptz,timestamptz,text[],uuid,boolean,uuid) from public, anon, authenticated;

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
  if p_id is null or p_title is null or length(btrim(p_title)) not between 1 and 80
     or p_amenities is null or cardinality(p_amenities) not between 1 and 3
     or array_position(p_amenities, null) is not null
     or not (p_amenities <@ array['bar_prep_table', 'salad_bar_table', 'oven']::text[])
     or p_num_people is null or p_num_people not between 1 and 20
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
  perform public.check_calendar_slot(p_start,p_end,chosen,owner_id,p_chef is not null,null);
  insert into public.booking_event
    (id, title, amenities, amenity, "user", start_time, end_time, num_people,
     additional_contacts, has_conflicts, approval_status)
  values (p_id, btrim(p_title), chosen, chosen[1], owner_id, p_start, p_end,
          p_num_people, contacts, '{}', case when p_chef is null then 'pending' else 'approved' end);
  return p_id;
end $$;
revoke all on function public.save_booking_request(uuid, text, text[], timestamptz, timestamptz, integer, text[], uuid) from public, anon;
grant execute on function public.save_booking_request(uuid, text, text[], timestamptz, timestamptz, integer, text[], uuid) to authenticated;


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

  if p_operation is null or p_operation not in ('edit', 'approve', 'cancel', 'resolve')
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
 then
    raise exception 'Only future pending or approved reservations can be changed'
      using errcode = '22023';
  end if;

  expected := jsonb_populate_record(null::public.booking_event, p_expected);
  if p_operation = 'approve' and expected.approval_status is distinct from 'pending' then
    raise exception 'Only pending reservations can be approved' using errcode = '55000';
  end if;

  if p_changes is not null then
    changes := jsonb_populate_record(null::public.booking_event, p_changes);
    if changes.title is null or length(btrim(changes.title)) not between 1 and 80
       or changes.amenities is null or cardinality(changes.amenities) not between 1 and 3
       or array_position(changes.amenities, null) is not null
       or not (changes.amenities <@ array['bar_prep_table', 'salad_bar_table', 'oven']::text[])
       or changes.num_people is null or changes.num_people not between 1 and 20
       or changes.additional_contacts is null or cardinality(changes.additional_contacts) > 10
       or array_position(changes.additional_contacts, null) is not null
       or changes.start_time is null or changes.end_time is null
       or not isfinite(changes.start_time) or not isfinite(changes.end_time)
       or changes.end_time <= changes.start_time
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

  if p_operation in ('resolve','approve') then
    if exists(select 1 from public.booking_event b where b.id<>p_id and b.approval_status='approved' and b.amenities && existing.amenities and b.start_time<existing.end_time and b.end_time>existing.start_time) then
      raise exception 'An approved booking uses this time' using errcode='23P01';
    end if;
    if p_operation='resolve' then
      if (select coalesce(jsonb_agg(b.id order by b.id),'[]'::jsonb) from public.booking_event b where b.id<>p_id and b.approval_status='pending' and b.amenities && existing.amenities and b.start_time<existing.end_time and b.end_time>existing.start_time) is distinct from p_expected->'decline' then
        raise exception 'Competing bookings changed' using errcode='55000';
      end if;
      update public.booking_event set approval_status='denied' where id in (select jsonb_array_elements_text(p_expected->'decline')::uuid);
      update public.booking_event set approval_status='approved' where id=p_id;
      return p_id;
    elsif exists(select 1 from public.booking_event b where b.id<>p_id and b.approval_status='pending' and b.amenities && existing.amenities and b.start_time<existing.end_time and b.end_time>existing.start_time) then
      raise exception 'Review competing bookings first' using errcode='55000';
    end if;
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
    perform public.check_calendar_slot(changes.start_time,changes.end_time,changes.amenities,coalesce(p_chef,existing."user"),true,p_id);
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

create or replace function public.cancel_booking_request(p_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  existing public.booking_event;
begin
  if owner_id is null or not exists (
    select 1 from public.users where userid = owner_id and (is_approved or is_admin)
  ) then
    raise exception 'Approved account required' using errcode = '42501';
  end if;
  if p_id is null then
    raise exception 'Reservation required' using errcode = '22023';
  end if;
  -- the same lock as every other booking write, so a cancel can't interleave
  -- with an approval of the same request
  perform pg_advisory_xact_lock(180001);
  select * into existing from public.booking_event
    where id = p_id and "user" = owner_id
    for update;
  -- someone else's request reads the same as a missing one
  if not found then
    raise exception 'Reservation not found' using errcode = 'P0002';
  end if;
  if existing.approval_status = 'cancelled' then
    return existing.id; -- retrying a cancel that already went through is fine
  end if;
  if existing.approval_status not in ('pending', 'approved') then
    raise exception 'Only pending or approved reservations can be cancelled'
      using errcode = '22023';
  end if;
  update public.booking_event set approval_status = 'cancelled' where id = p_id;
  return p_id;
end $$;
revoke all on function public.cancel_booking_request(uuid) from public, anon;
grant execute on function public.cancel_booking_request(uuid) to authenticated;

create function public.edit_chef_reservation(p_id uuid,p_expected jsonb,p_changes jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  booking public.booking_event;
  proposed public.booking_event;
begin
  perform 1 from public.users where userid=auth.uid() and (is_admin or is_approved) for share;
  if not found then raise exception 'Approved account required' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(180001);
  select * into booking from public.booking_event where id=p_id and "user"=auth.uid() for update;
  if not found then raise exception 'Reservation unavailable' using errcode='42501'; end if;
  if booking.approval_status not in ('approved','pending') or not (to_jsonb(booking) @> p_expected) then
    raise exception 'Reservation changed' using errcode='55000'; end if;
  proposed:=jsonb_populate_record(null::public.booking_event,p_changes);
  if proposed.title is null or length(trim(proposed.title)) not between 1 and 80 or proposed.num_people is null or proposed.num_people not between 1 and 20 or proposed.amenities is null or cardinality(proposed.amenities) not between 1 and 3 or not proposed.amenities <@ array['bar_prep_table','salad_bar_table','oven']::text[] or proposed.start_time is null or proposed.end_time is null or proposed.additional_contacts is null then
    raise exception 'Invalid booking' using errcode='22023'; end if;
  perform public.check_calendar_slot(proposed.start_time,proposed.end_time,proposed.amenities,auth.uid(),false,p_id);
  update public.booking_event set approval_status='pending',title=trim(proposed.title),start_time=proposed.start_time,end_time=proposed.end_time,amenities=proposed.amenities,num_people=proposed.num_people,additional_contacts=proposed.additional_contacts where id=p_id;
  return p_id;
end $$;
revoke all on function public.edit_chef_reservation(uuid,jsonb,jsonb) from public,anon;
grant execute on function public.edit_chef_reservation(uuid,jsonb,jsonb) to authenticated;

-- Return only the signed-in chef's own IDs, never the other party's identity.
create function public.chef_calendar_conflicts() returns setof uuid
language sql stable security definer set search_path='' as $$
  select b.id from public.booking_event b
  where b."user"=auth.uid() and b.approval_status in ('pending','approved')
    and exists(select 1 from public.booking_event other where other.id<>b.id
      and other.approval_status in ('pending','approved') and other.amenities && b.amenities
      and other.start_time<b.end_time and other.end_time>b.start_time)
$$;
revoke all on function public.chef_calendar_conflicts() from public,anon;
grant execute on function public.chef_calendar_conflicts() to authenticated;
notify pgrst,'reload schema';

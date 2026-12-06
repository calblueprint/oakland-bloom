-- Every amenity is available throughout kitchen hours unless a booking occupies it.
create or replace function public.check_calendar_slot(p_start timestamptz,p_end timestamptz,p_resources text[],p_owner uuid,p_admin boolean,p_edit uuid)
returns void language plpgsql set search_path = '' as $$
declare
  starts timestamp := p_start at time zone 'America/Los_Angeles';
  ends timestamp := p_end at time zone 'America/Los_Angeles';
begin
  if starts::date <> ends::date or starts::time < time '09:00' or ends::time > time '18:00'
    or ends<=starts or mod(extract(epoch from starts),1800)<>0 or mod(extract(epoch from ends),1800)<>0 then
    raise exception 'Choose half-hour slots between 9 am and 6 pm' using errcode='22023';
  end if;
  if exists(select 1 from public.booking_event b where b.id is distinct from p_edit and b.amenities && p_resources
    and b.start_time<p_end and b.end_time>p_start and (b.approval_status='approved' or
    (b.approval_status='pending' and (p_admin or b."user"=p_owner)))) then
    raise exception 'Equipment occupied' using errcode='23P01';
  end if;
end $$;

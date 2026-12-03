-- Reservation changes stay in the calendar. Chefs can still ask the bot about
-- bookings, and previously sent notices still work as quoted chat context.
drop trigger if exists queue_wa_booking_update on public.booking_event;
drop function if exists public.queue_wa_booking_update();

-- Stop older workers from requeueing a reservation notice after a draft fails.
-- An unknown send without a draft may already have reached Meta. It keeps its
-- owner so a late result can be recorded or the send can move to review.
create function public.suppress_wa_booking_notice() returns trigger
language plpgsql set search_path='' as $$
begin
    new.status:='failed';
    new.blocked_reason:='booking_alerts_disabled';
    new.body:=coalesce(new.draft_source_body,new.body);
    new.draft_source_body:=null;
    new.draft_expires_at:=null;
    new.send_owner:=null;
    new.send_started_at:=null;
    return new;
end;
$$;

revoke all on function public.suppress_wa_booking_notice() from public,anon,authenticated,service_role;

create trigger suppress_wa_booking_notice before insert or update on public.wa_notifications
    for each row when (new.kind='booking_update' and (new.status in ('pending','blocked')
        or (new.status='unknown' and new.draft_expires_at is not null)))
    execute function public.suppress_wa_booking_notice();

-- Run existing unsent rows through the same guard in this migration.
update public.wa_notifications set status=status
where kind='booking_update' and (status in ('pending','blocked')
    or (status='unknown' and draft_expires_at is not null));

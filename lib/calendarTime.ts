import { Temporal } from "temporal-polyfill";

export const CALENDAR_TIME_ZONE = "America/Los_Angeles";

// Format an instant as kitchen-local (Los Angeles) time.
export function formatCalendarDate(
  value: string | Date,
  options: Intl.DateTimeFormatOptions,
) {
  return new Intl.DateTimeFormat("en-US", {
    ...options,
    timeZone: CALENDAR_TIME_ZONE,
  }).format(new Date(value));
}

// "9:00 AM – 11:30 AM" in kitchen-local time.
export function calendarTimeRangeLabel(start: string, end: string) {
  const time = { hour: "numeric", minute: "2-digit" } as const;
  return `${formatCalendarDate(start, time)} – ${formatCalendarDate(end, time)}`;
}

// Include both kitchen dates for overnight or multi-day reservations.
export function calendarDateRangeLabel(
  start: string,
  end: string,
  options: Intl.DateTimeFormatOptions = {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  },
) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    ...options,
    timeZone: CALENDAR_TIME_ZONE,
  });
  const startLabel = formatter.format(new Date(start));
  const endLabel = formatter.format(new Date(end));
  return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;
}

export function toLocalInput(instant: string) {
  return Temporal.Instant.from(instant)
    .toZonedDateTimeISO(CALENDAR_TIME_ZONE)
    .toPlainDateTime()
    .toString({ smallestUnit: "minute" });
}

export function fromLocalInput(local: string) {
  // Reject DST gaps and repeated times instead of silently moving a request.
  return Temporal.ZonedDateTime.from(`${local}[${CALENDAR_TIME_ZONE}]`, {
    disambiguation: "reject",
  })
    .toInstant()
    .toString();
}

export function nextRequestTime() {
  let start = Temporal.Now.zonedDateTimeISO(CALENDAR_TIME_ZONE)
    .add({ hours: 1 })
    .with({
      minute: 0,
      second: 0,
      millisecond: 0,
      microsecond: 0,
      nanosecond: 0,
    });
  if (start.hour >= 18) start = start.add({ days: 1 }).with({ hour: 9 });
  else if (start.hour < 9) start = start.with({ hour: 9 });

  return {
    start: start.toInstant().toString(),
    end: start.add({ hours: 1 }).toInstant().toString(),
  };
}

// bookings must start in the future. the database rejects the rest too
// ("Choose a future start time" in create_booking_request); this lets the
// calendar and form say so before submitting
export const PAST_TIME_MESSAGE =
  "You can't book a time that has already started. Choose a later time.";

export function startsInPast(start: string | number) {
  return (typeof start === "number" ? start : Date.parse(start)) <= Date.now();
}

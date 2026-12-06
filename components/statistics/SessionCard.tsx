"use client";

// a client component only because it reuses ReservationCard's styles, whose
// file isn't marked "use client". ReservationCard itself is a button that
// opens a details panel; this copy of its layout is a link to the session on
// the reservations page, where that panel opens
import type { ChefSession } from "@/actions/supabase/queries/usageStatistics";
import {
  AmenityTag,
  AmenityTags,
  Chevron,
  DateSection,
  DayNumber,
  GuestCount,
  MonthYear,
  ReservationInfo,
  ReservationTime,
  StatusBadge,
  StatusSection,
  Weekday,
} from "@/components/ReservationCard/styles";
import { amenityLabel } from "@/lib/bookingRequest";
import { calendarTimeRangeLabel, formatCalendarDate } from "@/lib/calendarTime";
import { IconSvgs, statusIcon } from "@/lib/icons";
import { SessionCardLink } from "./styles";

export default function SessionCard({
  session,
  href,
}: {
  session: ChefSession;
  href: string;
}) {
  const start = session.start_time;

  return (
    <li>
      <SessionCardLink href={href}>
        <ReservationInfo>
          <DateSection>
            <Weekday>
              {formatCalendarDate(start, { weekday: "short" }).toUpperCase()}
            </Weekday>
            <DayNumber>
              {formatCalendarDate(start, { day: "numeric" })}
            </DayNumber>
            <MonthYear>
              {formatCalendarDate(start, { month: "short", year: "numeric" })}
            </MonthYear>
          </DateSection>

          <div>
            <ReservationTime>
              {calendarTimeRangeLabel(session.start_time, session.end_time)}
            </ReservationTime>
            <GuestCount>
              {session.num_people}{" "}
              {session.num_people === 1 ? "guest" : "guests"}
            </GuestCount>
            <AmenityTags>
              {session.amenities.map(amenity => (
                <AmenityTag key={amenity} $amenity={amenity}>
                  {IconSvgs.amenityTable}
                  {amenityLabel(amenity)}
                </AmenityTag>
              ))}
            </AmenityTags>
          </div>
        </ReservationInfo>

        <StatusSection>
          <StatusBadge $status={session.approval_status}>
            {statusIcon(session.approval_status)}
            {session.approval_status}
          </StatusBadge>
          <Chevron aria-hidden="true">{IconSvgs.chevronRight}</Chevron>
        </StatusSection>
      </SessionCardLink>
    </li>
  );
}

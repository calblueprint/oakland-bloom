"use client";

// a client component only because it reuses ReservationCard's styles, whose
// file isn't marked "use client". ReservationCard itself is a button that
// opens a details panel, so this is a read-only copy of its layout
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
import { SessionCardBox } from "./styles";

// the chevron is only decoration here, as asked: sessions have no panel
export default function SessionCard({ session }: { session: ChefSession }) {
  const start = session.start_time;

  return (
    <SessionCardBox>
      <ReservationInfo>
        <DateSection>
          <Weekday>
            {formatCalendarDate(start, { weekday: "short" }).toUpperCase()}
          </Weekday>
          <DayNumber>{formatCalendarDate(start, { day: "numeric" })}</DayNumber>
          <MonthYear>
            {formatCalendarDate(start, { month: "short", year: "numeric" })}
          </MonthYear>
        </DateSection>

        <div>
          <ReservationTime>
            {calendarTimeRangeLabel(session.start_time, session.end_time)}
          </ReservationTime>
          <GuestCount>
            {session.num_people} {session.num_people === 1 ? "guest" : "guests"}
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
    </SessionCardBox>
  );
}

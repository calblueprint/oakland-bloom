"use client";

import type { CalendarReservation } from "@/types/reservations";
import { amenityLabel } from "@/lib/bookingRequest";
import { calendarTimeRangeLabel, formatCalendarDate } from "@/lib/calendarTime";
import { IconSvgs, statusIcon } from "@/lib/icons";
import {
  AmenityTag,
  CardAmenityTags,
  CardGuestCount,
  CardTime,
  Chevron,
  DateSection,
  DayNumber,
  MonthYear,
  ReservationInfo,
  ReservationTitle,
  StatusBadge,
  StatusSection,
  StyledCard,
  Weekday,
} from "./styles";

type ReservationCardProps = {
  reservation: CalendarReservation;
  // whether this card's details panel is open
  selected: boolean;
  completed: boolean;
  compactStatus: boolean;
  onSelect: () => void;
};

// Date() converts the reservation time's string into a JS Date Object

export function ReservationCard({
  reservation,
  selected,
  completed,
  compactStatus,
  onSelect,
}: ReservationCardProps) {
  const start = reservation.start_time;
  const weekday = formatCalendarDate(start, { weekday: "short" });
  const day = formatCalendarDate(start, { day: "numeric" });
  const monthYear = formatCalendarDate(start, {
    month: "short",
    year: "numeric",
  });

  return (
    <StyledCard
      id={`reservation-card-${reservation.id}`}
      type="button"
      $selected={selected}
      aria-pressed={selected}
      aria-controls={selected ? "reservation-details" : undefined}
      onClick={onSelect}
    >
      <ReservationInfo>
        <DateSection>
          <Weekday>{weekday.toUpperCase()}</Weekday>
          <DayNumber>{day}</DayNumber>
          <MonthYear>{monthYear}</MonthYear>
        </DateSection>

        <div>
          <ReservationTitle>{reservation.title}</ReservationTitle>
          <CardTime>
            {calendarTimeRangeLabel(
              reservation.start_time,
              reservation.end_time,
            )}
          </CardTime>

          <CardGuestCount>
            {reservation.num_people}{" "}
            {reservation.num_people === 1 ? "guest" : "guests"}
          </CardGuestCount>

          <CardAmenityTags>
            {reservation.amenities.map(amenity => (
              <AmenityTag key={amenity} $amenity={amenity}>
                {IconSvgs.amenityTable}
                {amenityLabel(amenity)}
              </AmenityTag>
            ))}
          </CardAmenityTags>
        </div>
      </ReservationInfo>

      <StatusSection $compact={compactStatus}>
        <StatusBadge $status={reservation.approval_status}>
          {statusIcon(reservation.approval_status)}
          {completed ? "Completed" : reservation.approval_status}
        </StatusBadge>
        <Chevron>{IconSvgs.chevronRight}</Chevron>
      </StatusSection>
    </StyledCard>
  );
}

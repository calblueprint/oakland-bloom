"use client";

// reuse existing reservation card styling
import type { CalendarReservation } from "@/types/reservations";
import {
  AmenityTag,
  AmenityTags,
  DateSection,
  DayNumber,
  GuestCount,
  MonthYear,
  ReservationInfo,
  ReservationTime,
  StatusBadge,
  Weekday,
} from "@/components/ReservationCard/styles";
import { amenityLabel } from "@/lib/bookingRequest";
import { calendarTimeRangeLabel, formatCalendarDate } from "@/lib/calendarTime";
import { IconSvgs, statusIcon } from "@/lib/icons";
// admin-specific styling
import {
  AdminActions,
  AdminActionSection,
  AdminStyledCard,
  ApproveButton,
  ChevronButton,
  ClickableReservationContent,
  DenyButton,
} from "./styles";

type AdminReservationCardProps = {
  reservation: CalendarReservation;
  selected: boolean;
  showActions: boolean;
  onSelect: () => void;
  onApprove: () => void;
  onDeny: () => void;
};

export function AdminReservationCard({
  reservation,
  selected,
  showActions,
  onSelect,
  onApprove,
  onDeny,
}: AdminReservationCardProps) {
  const start = reservation.start_time;

  const weekday = formatCalendarDate(start, {
    weekday: "short",
  });

  const day = formatCalendarDate(start, {
    day: "numeric",
  });

  const monthYear = formatCalendarDate(start, {
    month: "short",
    year: "numeric",
  });

  const status = reservation.approval_status;

  return (
    <AdminStyledCard $selected={selected}>
      <ClickableReservationContent
        id={`admin-reservation-card-${reservation.id}`}
        type="button"
        aria-pressed={selected}
        onClick={onSelect}
      >
        <ReservationInfo as="span">
          <DateSection as="span">
            <Weekday>{weekday.toUpperCase()}</Weekday>
            <DayNumber>{day}</DayNumber>
            <MonthYear>{monthYear}</MonthYear>
          </DateSection>

          <span>
            <ReservationTime as="span" style={{ display: "block" }}>
              {calendarTimeRangeLabel(
                reservation.start_time,
                reservation.end_time,
              )}
            </ReservationTime>

            <GuestCount as="span" style={{ display: "block" }}>
              {reservation.num_people}{" "}
              {reservation.num_people === 1 ? "guest" : "guests"}
            </GuestCount>

            <AmenityTags as="span">
              {reservation.amenities.map(amenity => (
                <AmenityTag key={amenity} $amenity={amenity}>
                  {IconSvgs.amenityTable}
                  {amenityLabel(amenity)}
                </AmenityTag>
              ))}
            </AmenityTags>
          </span>
        </ReservationInfo>
      </ClickableReservationContent>
      <AdminActionSection>
        {showActions && status === "pending" && (
          <AdminActions>
            <ApproveButton type="button" onClick={onApprove}>
              {statusIcon("approved")}
              Approve Request
            </ApproveButton>

            <DenyButton type="button" onClick={onDeny}>
              {statusIcon("denied")}
              Deny Request
            </DenyButton>
          </AdminActions>
        )}

        {showActions && status !== "pending" && (
          <StatusBadge $status={status}>
            {statusIcon(status)}
            {status}
          </StatusBadge>
        )}

        <ChevronButton
          type="button"
          aria-label="View reservation details"
          aria-pressed={selected}
          onClick={onSelect}
        >
          {IconSvgs.chevronRight}
        </ChevronButton>
      </AdminActionSection>
    </AdminStyledCard>
  );
}

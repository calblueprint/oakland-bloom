import type { CalendarReservation } from "@/types/reservations";
import type { ReservationContact } from "../ReservationForm/ReservationForm";
import {
  calendarDateRangeLabel,
  calendarTimeRangeLabel,
} from "@/lib/calendarTime";
import { AmenityChip } from "../AmenityChip/AmenityChip";
import { CalendarIcon } from "../CalendarIcon/CalendarIcon";
import {
  DateLine,
  DetailsPanel,
  FieldLabel,
  IconButton,
  PanelActions,
  PanelAmenities,
  PanelButton,
  PanelHeader,
  StatusBadge,
} from "../ReservationForm/styles";

export function ReservationDetails({
  reservation,
  contact,
  onClose,
  onEdit,
  onCancel,
}: {
  reservation: CalendarReservation;
  contact: ReservationContact;
  onClose: () => void;
  onEdit: () => void;
  onCancel: () => void;
}) {
  return (
    <DetailsPanel
      onKeyDown={e => {
        if (e.key === "Escape") onClose();
      }}
      aria-label="Reservation details"
    >
      <PanelHeader>
        <h2>Reservation Details</h2>
        <IconButton
          type="button"
          aria-label="Close reservation details"
          onClick={onClose}
        >
          <CalendarIcon name="close" />
        </IconButton>
      </PanelHeader>
      <StatusBadge $status={reservation.approval_status}>
        {reservation.approval_status}
      </StatusBadge>
      <hr />
      <h3>{reservation.title}</h3>
      <DateLine>
        <CalendarIcon name="date" />
        {calendarDateRangeLabel(reservation.start_time, reservation.end_time)}
      </DateLine>
      <DateLine>
        <CalendarIcon name="time" />
        {calendarTimeRangeLabel(reservation.start_time, reservation.end_time)}
      </DateLine>
      <p>
        {reservation.num_people}{" "}
        {reservation.num_people === 1 ? "chef" : "chefs"}
      </p>
      <hr />
      <FieldLabel>Amenities</FieldLabel>
      <PanelAmenities>
        {reservation.amenities.map(a => (
          <AmenityChip key={a} amenity={a} />
        ))}
      </PanelAmenities>
      <hr />
      <FieldLabel>Contact Information</FieldLabel>
      <p>{contact.name}</p>
      <p>{contact.email}</p>
      {reservation.additional_contacts.map(email => (
        <p key={email}>{email}</p>
      ))}
      <PanelActions>
        <PanelButton type="button" onClick={onEdit}>
          Edit Reservation
        </PanelButton>
        <PanelButton type="button" $danger onClick={onCancel}>
          Cancel Reservation
        </PanelButton>
      </PanelActions>
    </DetailsPanel>
  );
}

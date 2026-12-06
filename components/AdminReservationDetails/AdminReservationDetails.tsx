"use client";

import type { CalendarReservation } from "@/types/reservations";
import { AmenityTag } from "@/components/ReservationCard/styles";
import {
  Actions,
  Backdrop,
  Heading,
  InfoIcon,
  InfoList,
  InfoRow,
  Section,
  SectionLabel,
} from "@/components/ReservationDetails/styles";
import { amenityLabel } from "@/lib/bookingRequest";
import {
  calendarDateRangeLabel,
  calendarTimeRangeLabel,
} from "@/lib/calendarTime";
import { IconSvgs, statusIcon } from "@/lib/icons";
import { formatPhone } from "@/lib/phone";
import {
  AdminDivider,
  AdminPanel,
  DetailsContent,
  PanelApproveButton,
  PanelDenyButton,
} from "./styles";

type AdminReservationDetailsProps = {
  reservation: CalendarReservation;
  owner: {
    email: string;
    phone: string;
  };
  onClose: () => void;
  onApprove: () => void;
  onDeny: () => void;
};

export function AdminReservationDetails({
  reservation,
  owner,
  onClose,
  onApprove,
  onDeny,
}: AdminReservationDetailsProps) {
  return (
    <>
      <Backdrop onClick={onClose} />

      <AdminPanel
        id="admin-reservation-details"
        aria-labelledby="admin-reservation-details-heading"
      >
        <Heading id="admin-reservation-details-heading">
          Reservation Details
        </Heading>

        <AdminDivider />

        <DetailsContent>
          {/* Reservation information */}
          <Section>
            <SectionLabel>{reservation.title}</SectionLabel>

            <InfoList>
              <InfoRow>
                <InfoIcon>{IconSvgs.calendar}</InfoIcon>
                {calendarDateRangeLabel(
                  reservation.start_time,
                  reservation.end_time,
                )}
              </InfoRow>

              <InfoRow>
                <InfoIcon>{IconSvgs.clock}</InfoIcon>
                {calendarTimeRangeLabel(
                  reservation.start_time,
                  reservation.end_time,
                )}
              </InfoRow>

              <InfoRow>
                <InfoIcon>{IconSvgs.people}</InfoIcon>
                {reservation.num_people}{" "}
                {reservation.num_people === 1 ? "guest" : "guests"}
              </InfoRow>
            </InfoList>
          </Section>

          <AdminDivider />

          {/* Amenities */}
          <Section>
            <SectionLabel>Amenities</SectionLabel>

            {reservation.amenities.map(amenity => (
              <AmenityTag key={amenity} $amenity={amenity}>
                {IconSvgs.amenityTable}
                {amenityLabel(amenity)}
              </AmenityTag>
            ))}
          </Section>

          <AdminDivider />

          {/* Contact information */}
          <Section>
            <SectionLabel>Contact</SectionLabel>

            <InfoList>
              {owner.email && (
                <InfoRow $muted>
                  <InfoIcon>{IconSvgs.mail}</InfoIcon>
                  {owner.email}
                </InfoRow>
              )}

              {owner.phone && (
                <InfoRow $muted>
                  <InfoIcon>{IconSvgs.phone}</InfoIcon>
                  {formatPhone(owner.phone)}
                </InfoRow>
              )}
            </InfoList>
          </Section>
        </DetailsContent>

        {/* Approval actions */}
        {reservation.approval_status === "pending" && (
          <>
            <AdminDivider />

            <Actions>
              <PanelApproveButton type="button" onClick={onApprove}>
                {statusIcon("approved")}
                Approve Request
              </PanelApproveButton>

              <PanelDenyButton type="button" onClick={onDeny}>
                {statusIcon("denied")}
                Deny Request
              </PanelDenyButton>
            </Actions>
          </>
        )}
      </AdminPanel>
    </>
  );
}

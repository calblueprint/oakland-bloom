"use client";

import type { Amenity } from "@/lib/bookingRequest";
import type { AdminCalendarReservation } from "@/types/reservations";
import { useEffect, useRef, useState, useTransition } from "react";
import { manageAdminReservation } from "@/actions/reservations/manageAdminReservation";
import { AMENITIES } from "@/lib/bookingRequest";
import {
  calendarDateRangeLabel,
  calendarTimeRangeLabel,
} from "@/lib/calendarTime";
import { IconSvgs } from "@/lib/icons";
import { formatPhone } from "@/lib/phone";
import { AmenityChip } from "../AmenityChip/AmenityChip";
import { AmenityPicker, AmenitySelection } from "../AmenityPicker";
import { CalendarIcon } from "../CalendarIcon/CalendarIcon";
import { CalendarView } from "../CalendarView/CalendarView";
import {
  Experience,
  Notice,
  Page,
  PageHeader,
  Shell,
  Workspace,
} from "../ReservationExperience/styles";
import { ReservationForm } from "../ReservationForm/ReservationForm";
import {
  DateLine,
  IconButton,
  PanelAmenities,
  PanelHeader,
  StatusBadge,
  SubmitError,
} from "../ReservationForm/styles";
import {
  AdminDetails,
  DetailActions,
  DetailHeading,
  DetailLabel,
  DetailSection,
} from "./styles";

export function AdminCalendar({
  reservations,
}: {
  reservations: AdminCalendarReservation[];
}) {
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [selectedId, setSelectedId] = useState<string>();
  const [operation, setOperation] = useState<{
    mode: "edit" | "cancel";
    booking: AdminCalendarReservation;
  }>();
  const mode = operation?.mode ?? "details";
  const [openedAt, setOpenedAt] = useState(0);
  const [editingTime, setEditingTime] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cancelling, startCancel] = useTransition();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const busy = saving || cancelling;
  const workspace = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const confirmation = useRef<HTMLParagraphElement>(null);
  const selected = reservations.find(booking => booking.id === selectedId);

  const canManage =
    selected &&
    (selected.approval_status === "approved" ||
      selected.approval_status === "pending") &&
    Date.parse(selected.start_time) > openedAt;

  useEffect(() => {
    if (mode === "cancel") confirmation.current?.focus();
    if (selectedId && mode === "details") {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "nearest" });
    }
  }, [selectedId, mode]);

  const closeDetails = () => {
    const id = selectedId;
    setSelectedId(undefined);
    setOperation(undefined);
    setError("");

    requestAnimationFrame(() => {
      workspace.current
        ?.querySelector<HTMLElement>(
          `[data-reservation-id="${CSS.escape(id ?? "")}"]`,
        )
        ?.focus();
    });
  };

  const changeAmenities = (next: Amenity[]) => {
    if (busy) return;
    setAmenities(next);
    if (
      selected &&
      next.length &&
      !next.some(amenity => selected.amenities.includes(amenity))
    ) {
      closeDetails();
    }
  };

  const cancelReservation = () => {
    if (operation?.mode !== "cancel" || !canManage || busy) return;
    setError("");
    startCancel(async () => {
      try {
        const result = await manageAdminReservation(operation.booking, {
          type: "cancel",
        });
        if (result.error) setError(result.error);
        else {
          closeDetails();
          setNotice("Reservation cancelled.");
        }
      } catch {
        setError("The reservation could not be cancelled. Please try again.");
      }
    });
  };

  return (
    <Shell>
      <Page>
        <PageHeader>
          <h1>Open Test Kitchen Reservations</h1>
        </PageHeader>
        {notice && <Notice role="status">{notice}</Notice>}
        <Experience $editing={!!selected}>
          <Workspace ref={workspace} aria-label="Kitchen reservations">
            <CalendarView
              admin
              disabled={busy}
              reservations={reservations}
              selectedId={selectedId}
              amenities={amenities}
              onViewReservation={reservation => {
                setSelectedId(reservation.id);
                setOpenedAt(Date.now());
                setOperation(undefined);
                setError("");
                setNotice("");
              }}
              controls={
                <AmenityPicker
                  amenities={amenities}
                  onChange={changeAmenities}
                  disabled={busy}
                />
              }
              chips={
                <AmenitySelection
                  amenities={amenities}
                  onRemove={
                    busy
                      ? undefined
                      : amenity =>
                          changeAmenities(
                            amenities.filter(item => item !== amenity),
                          )
                  }
                />
              }
            />
          </Workspace>
          {selected && operation?.mode === "edit" && (
            <ReservationForm
              key={operation.booking.id}
              selection={{
                start: operation.booking.start_time,
                end: operation.booking.end_time,
              }}
              edit={{
                title: operation.booking.title,
                numPeople: operation.booking.num_people,
                additionalContacts: operation.booking.additional_contacts,
                save: details =>
                  manageAdminReservation(operation.booking, {
                    type: "edit",
                    details,
                  }),
              }}
              editingTime={editingTime}
              onEditingTimeChange={setEditingTime}
              amenities={AMENITIES.filter(item =>
                operation.booking.amenities.includes(item.value),
              ).map(item => item.value)}
              contact={operation.booking.chef}
              onCancel={() => setOperation(undefined)}
              onPendingChange={setSaving}
              onSuccess={() => {
                setOperation(undefined);
                setNotice("Reservation updated.");
              }}
            />
          )}
          {selected && mode !== "edit" && (
            <AdminDetails
              aria-labelledby="admin-reservation-heading"
              onKeyDown={event => {
                if (event.key !== "Escape" || busy) return;
                if (mode === "cancel") setOperation(undefined);
                else closeDetails();
              }}
            >
              <PanelHeader>
                <div>
                  <DetailHeading
                    id="admin-reservation-heading"
                    ref={heading}
                    tabIndex={-1}
                  >
                    {selected.chef.name}
                  </DetailHeading>
                  <DetailLabel>{selected.title}</DetailLabel>
                </div>
                <IconButton
                  type="button"
                  aria-label="Close reservation details"
                  onClick={closeDetails}
                  disabled={busy}
                >
                  <CalendarIcon name="close" />
                </IconButton>
              </PanelHeader>
              {selected.approval_status === "pending" && (
                <StatusBadge $status="pending">Pending</StatusBadge>
              )}
              <DetailSection aria-label="Reservation time and guests">
                <DateLine>
                  <CalendarIcon name="date" />
                  {calendarDateRangeLabel(
                    selected.start_time,
                    selected.end_time,
                  )}
                </DateLine>
                <DateLine>
                  <CalendarIcon name="time" />
                  {calendarTimeRangeLabel(
                    selected.start_time,
                    selected.end_time,
                  )}
                </DateLine>
                <DateLine>
                  {IconSvgs.people}
                  {selected.num_people}{" "}
                  {selected.num_people === 1 ? "guest" : "guests"}
                </DateLine>
              </DetailSection>
              <DetailSection aria-label="Amenities">
                <DetailLabel>Amenities</DetailLabel>
                <PanelAmenities>
                  {selected.amenities.map(amenity => (
                    <AmenityChip key={amenity} amenity={amenity} />
                  ))}
                </PanelAmenities>
              </DetailSection>
              <DetailSection aria-label="Contact">
                <DetailLabel>Contact</DetailLabel>
                {Array.from(
                  new Set(
                    [
                      selected.chef.email,
                      ...selected.additional_contacts,
                    ].filter(Boolean),
                  ),
                ).map(email => (
                  <DateLine key={email}>
                    {IconSvgs.mail}
                    <a href={`mailto:${email}`}>{email}</a>
                  </DateLine>
                ))}
                {selected.chef.phone && (
                  <DateLine>
                    {IconSvgs.phone}
                    <a href={`tel:${selected.chef.phone}`}>
                      {formatPhone(selected.chef.phone)}
                    </a>
                  </DateLine>
                )}
              </DetailSection>
              <DetailActions aria-label="Reservation management">
                {mode === "cancel" && canManage ? (
                  <>
                    <p ref={confirmation} tabIndex={-1}>
                      Cancel this reservation?
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setOperation(undefined);
                        setError("");
                      }}
                    >
                      Keep Reservation
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={cancelReservation}
                    >
                      {cancelling ? "Cancelling…" : "Confirm Cancellation"}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={!canManage || busy}
                      onClick={() => {
                        setEditingTime(true);
                        setOperation({ mode: "edit", booking: selected });
                      }}
                    >
                      Edit Reservation
                    </button>
                    <button
                      type="button"
                      disabled={!canManage || busy}
                      onClick={() =>
                        setOperation({ mode: "cancel", booking: selected })
                      }
                    >
                      Cancel Reservation
                    </button>
                  </>
                )}
                {!canManage && (
                  <p>
                    Only upcoming pending or approved reservations can be edited
                    or cancelled.
                  </p>
                )}
                {error && <SubmitError role="alert">{error}</SubmitError>}
              </DetailActions>
            </AdminDetails>
          )}
        </Experience>
      </Page>
    </Shell>
  );
}

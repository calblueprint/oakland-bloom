"use client";

import type { Amenity, SelectedTime } from "@/lib/bookingRequest";
import type {
  AdminCalendarReservation,
  CalendarChef,
} from "@/types/reservations";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  bookForChef,
  manageAdminReservation,
} from "@/actions/reservations/manageAdminReservation";
import { AMENITIES } from "@/lib/bookingRequest";
import {
  calendarDateRangeLabel,
  calendarTimeRangeLabel,
  nextRequestTime,
} from "@/lib/calendarTime";
import { groupCompetingReservations } from "@/lib/competingReservations";
import { IconSvgs } from "@/lib/icons";
import { formatPhone } from "@/lib/phone";
import { AmenityChip } from "../AmenityChip/AmenityChip";
import { AmenityPicker, AmenitySelection } from "../AmenityPicker";
import { CalendarIcon } from "../CalendarIcon/CalendarIcon";
import { CalendarView } from "../CalendarView/CalendarView";
import {
  Experience,
  Instruction,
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
  AdminCalendarButton,
  AdminCalendarControls,
  AdminDetails,
  ConflictNotice,
  DetailActions,
  DetailHeading,
  DetailLabel,
  DetailSection,
} from "./styles";

export function AdminCalendar({
  reservations,
  chefs,
}: {
  reservations: AdminCalendarReservation[];
  chefs: CalendarChef[];
}) {
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [selection, setSelection] = useState<SelectedTime | null>(null);
  const [chefId, setChefId] = useState("");
  const [formAmenities, setFormAmenities] = useState<Amenity[]>([]);
  const [draft, setDraft] = useState({ title: "", numPeople: 1 });
  const [reviewingConflicts, setReviewingConflicts] = useState(false);
  const [selectedId, setSelectedId] = useState<string>();
  const [operation, setOperation] = useState<
    | { mode: "book" }
    | { mode: "edit" | "cancel"; booking: AdminCalendarReservation }
  >();
  const mode = operation?.mode ?? "details";
  const [openedAt, setOpenedAt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [submitting, startSubmit] = useTransition();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const busy = saving || submitting;
  const workspace = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const confirmation = useRef<HTMLParagraphElement>(null);
  const selected = reservations.find(booking => booking.id === selectedId);

  const conflictsById = useMemo(
    () => groupCompetingReservations(reservations),
    [reservations],
  );
  const conflicts = (selectedId && conflictsById.get(selectedId)) || [];
  const hasApprovedConflict = conflicts.some(
    booking => booking.approval_status === "approved",
  );
  const editing = operation?.mode === "edit" ? operation.booking : undefined;
  const formOpen = mode === "book" || mode === "edit";
  const chefOptions =
    editing && !chefs.some(chef => chef.id === editing.chef.id)
      ? [editing.chef, ...chefs]
      : chefs;
  const contact = chefOptions.find(chef => chef.id === chefId) ?? {
    name: "",
    email: "",
  };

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

  const closeForm = () => {
    setOperation(undefined);
    setSelection(null);
  };

  const beginBooking = () => {
    closeDetails();
    setNotice("");
    setOperation({ mode: "book" });
    setChefId("");
    setFormAmenities(amenities);
    setDraft({ title: "", numPeople: 1 });
    setSelection(nextRequestTime());
  };

  const showReservation = (reservation: AdminCalendarReservation) => {
    setSelectedId(reservation.id);
    setOpenedAt(Date.now());
    setOperation(undefined);
    setReviewingConflicts(false);
    setError("");
    setNotice("");
  };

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

  const changeStatus = (type: "approve" | "cancel") => {
    const booking =
      type === "cancel" && operation?.mode === "cancel"
        ? operation.booking
        : selected;
    if (!booking || !canManage || busy) return;
    setError("");
    startSubmit(async () => {
      try {
        const result = await manageAdminReservation(booking, { type });
        if (result.error) setError(result.error);
        else {
          if (type === "cancel") closeDetails();
          setNotice(
            type === "cancel"
              ? "Reservation cancelled."
              : "Reservation approved.",
          );
        }
      } catch {
        setError(
          "The reservation status could not be changed. Please try again.",
        );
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
        <Experience $editing={!!selected || formOpen}>
          <Workspace ref={workspace} aria-label="Kitchen reservations">
            <CalendarView
              admin
              disabled={busy}
              reservations={reservations}
              conflictsById={conflictsById}
              draftBookingId={editing?.id}
              selection={formOpen ? selection : null}
              draft={draft}
              availabilityAmenities={formOpen ? formAmenities : undefined}
              onSelectTime={
                formOpen
                  ? time => {
                      setNotice("");
                      setSelection(time);
                    }
                  : undefined
              }
              onUnavailable={setNotice}
              selectedId={selectedId}
              amenities={amenities}
              onViewReservation={reservation => {
                if (!formOpen) showReservation(reservation);
              }}
              controls={
                <AdminCalendarControls>
                  <AmenityPicker
                    amenities={formOpen ? formAmenities : amenities}
                    onChange={formOpen ? setFormAmenities : changeAmenities}
                    disabled={busy}
                  />
                  <AdminCalendarButton
                    $primary={!formOpen}
                    type="button"
                    disabled={busy}
                    onClick={formOpen ? closeForm : beginBooking}
                  >
                    {formOpen ? "Back to calendar" : "+ Book for chef"}
                  </AdminCalendarButton>
                </AdminCalendarControls>
              }
              chips={
                <AmenitySelection
                  amenities={formOpen ? formAmenities : amenities}
                  onRemove={
                    busy
                      ? undefined
                      : amenity =>
                          formOpen
                            ? setFormAmenities(
                                formAmenities.filter(item => item !== amenity),
                              )
                            : changeAmenities(
                                amenities.filter(item => item !== amenity),
                              )
                  }
                />
              }
            />
            <Instruction>
              {formOpen
                ? "Drag on the calendar to choose a date, or enter a time in the form."
                : "Select a reservation for details, or use Book for chef to create one."}
            </Instruction>
          </Workspace>
          {formOpen && selection && (
            <ReservationForm
              key={editing?.id ?? "book-for-chef"}
              selection={selection}
              edit={
                editing && {
                  title: editing.title,
                  numPeople: editing.num_people,
                  additionalContacts: editing.additional_contacts,
                }
              }
              admin={{
                chefs: chefOptions,
                chefId,
                onChefChange: setChefId,
                onAmenitiesChange: setFormAmenities,
                save: details =>
                  editing
                    ? manageAdminReservation(editing, {
                        type: "edit",
                        details,
                        chefId,
                      })
                    : bookForChef(details, chefId),
              }}
              editingTime
              amenities={formAmenities}
              contact={contact}
              onSelectionChange={setSelection}
              onDraftChange={setDraft}
              onCancel={closeForm}
              onPendingChange={setSaving}
              onSuccess={() => {
                closeForm();
                setNotice(
                  editing ? "Reservation updated." : "Reservation booked.",
                );
              }}
            />
          )}
          {selected && !formOpen && (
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
              {!!conflicts.length && (
                <ConflictNotice>
                  <strong>
                    ⓘ {conflicts.length} competing{" "}
                    {conflicts.length === 1 ? "reservation" : "reservations"}
                  </strong>
                  <p>Shared amenities during this time.</p>
                  <button
                    type="button"
                    aria-expanded={reviewingConflicts}
                    disabled={busy}
                    onClick={() => setReviewingConflicts(open => !open)}
                  >
                    {reviewingConflicts ? "Hide conflicts" : "Review conflicts"}
                  </button>
                  {reviewingConflicts && (
                    <ul>
                      {conflicts.map(booking => (
                        <li key={booking.id}>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => showReservation(booking)}
                          >
                            {booking.chef.name} ·{" "}
                            {calendarTimeRangeLabel(
                              booking.start_time,
                              booking.end_time,
                            )}{" "}
                            · {booking.approval_status}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </ConflictNotice>
              )}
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
                      onClick={() => changeStatus("cancel")}
                    >
                      {submitting ? "Cancelling…" : "Confirm Cancellation"}
                    </button>
                  </>
                ) : (
                  <>
                    {selected.approval_status === "pending" && (
                      <>
                        <button
                          className="approve"
                          type="button"
                          disabled={!canManage || busy || hasApprovedConflict}
                          onClick={() => changeStatus("approve")}
                        >
                          {submitting ? "Approving…" : "Approve Reservation"}
                        </button>
                        {canManage && hasApprovedConflict && (
                          <p>
                            An approved reservation already uses these amenities
                            during this time.
                          </p>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      disabled={!canManage || busy}
                      onClick={() => {
                        setChefId(selected.chef.id);
                        setSelection({
                          start: selected.start_time,
                          end: selected.end_time,
                        });
                        setFormAmenities(
                          AMENITIES.filter(item =>
                            selected.amenities.includes(item.value),
                          ).map(item => item.value),
                        );
                        setDraft({
                          title: selected.title,
                          numPeople: selected.num_people,
                        });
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

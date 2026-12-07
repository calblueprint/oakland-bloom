"use client";

import type { Amenity, SelectedTime } from "@/lib/bookingRequest";
import type {
  AdminCalendarReservation,
  CalendarChef,
} from "@/types/reservations";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  bookForChef,
  manageAdminReservation,
} from "@/actions/reservations/manageAdminReservation";
import { AMENITIES } from "@/lib/bookingRequest";
import {
  calendarDateRangeLabel,
  calendarTimeRangeLabel,
} from "@/lib/calendarTime";
import { groupCompetingReservations } from "@/lib/competingReservations";
import { IconSvgs } from "@/lib/icons";
import { formatPhone } from "@/lib/phone";
import { AmenityChip } from "../AmenityChip/AmenityChip";
import { AmenityPicker, AmenitySelection } from "../AmenityPicker";
import {
  CalendarControls,
  CalendarModeButton,
} from "../CalendarControls/styles";
import { CalendarIcon } from "../CalendarIcon/CalendarIcon";
import { CalendarKey } from "../CalendarKey/CalendarKey";
import { CalendarView } from "../CalendarView/CalendarView";
import { CancelReservationDialog } from "../CancelReservationDialog/CancelReservationDialog";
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
import { ConflictReview } from "./ConflictReview";
import {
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
  const [eligible, setEligible] = useState<Amenity[]>([]);
  const updateEligible = useCallback((items: Amenity[]) => {
    setEligible(items);
    if (!items.length) setSelection(null);
  }, []);
  const [saving, setSaving] = useState(false);
  const [submitting, startSubmit] = useTransition();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(timer);
  }, [notice]);
  const busy = saving || submitting;
  const workspace = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const validator = useRef<((time: SelectedTime) => boolean) | null>(null);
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
  const calendarAmenities = formOpen ? formAmenities : amenities;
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
      selected.approval_status === "pending");

  useEffect(() => {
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
    setChefId(
      (chefs.find(chef => chef.name === "John Doe") ?? chefs[0])?.id ?? "",
    );
    const resources = amenities.length
      ? amenities
      : AMENITIES.map(a => a.value);
    setAmenities(resources);
    setFormAmenities(resources);
    setDraft({ title: "", numPeople: 1 });
    setSelection(null);
  };

  const showReservation = (reservation: AdminCalendarReservation) => {
    setSelectedId(reservation.id);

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
    <Shell data-calendar-role="admin">
      <Page>
        <PageHeader>
          <h1>Open Test Kitchen Reservations</h1>
        </PageHeader>
        {notice && <Notice role="status">{notice}</Notice>}
        <Experience $editing={!!selected || !!selection}>
          <Workspace ref={workspace} aria-label="Kitchen reservations">
            <CalendarView
              admin
              validator={validator}
              onEligibleChange={updateEligible}
              onNavigate={() => {
                closeDetails();
                closeForm();
              }}
              disabled={busy}
              reservations={reservations}
              conflictsById={conflictsById}
              draftBookingId={editing?.id}
              selection={formOpen ? selection : null}
              draft={draft}
              adminBooking={formOpen}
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
              amenities={calendarAmenities}
              onViewReservation={reservation => {
                showReservation(reservation);
                setSelection(null);
              }}
              controls={
                <CalendarControls>
                  <AmenityPicker
                    amenities={calendarAmenities}
                    onChange={
                      formOpen
                        ? items => {
                            setFormAmenities(items);
                            setAmenities(items);
                          }
                        : changeAmenities
                    }
                    disabled={busy}
                  />
                  <CalendarModeButton
                    $primary={!formOpen}
                    type="button"
                    disabled={busy}
                    onClick={formOpen ? closeForm : beginBooking}
                  >
                    {formOpen ? "Back to calendar" : "+ Book for chef"}
                  </CalendarModeButton>
                </CalendarControls>
              }
              chips={
                <AmenitySelection
                  amenities={calendarAmenities}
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
                ? "Drag on available time slots to create a reservation."
                : "Select a reservation for details, or use Book for chef to create one."}
            </Instruction>
            <CalendarKey availability={formOpen && formAmenities.length > 0} />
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
              directory={chefs}
              validateTime={time => validator.current?.(time) ?? false}
              partial={eligible.length < formAmenities.length}
              amenities={eligible}
              contact={contact}
              onSelectionChange={setSelection}
              onDraftChange={setDraft}
              onCancel={closeForm}
              onPendingChange={setSaving}
              onSuccess={id => {
                setSelectedId(id);
                closeForm();
                setNotice(
                  editing
                    ? "Reservation updated."
                    : "Reservation booked for " + contact.name,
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
              <StatusBadge $status={selected.approval_status}>
                {selected.approval_status}
              </StatusBadge>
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
                    <ConflictReview
                      booking={selected}
                      conflicts={conflictsById}
                      onClose={() => setReviewingConflicts(false)}
                      onSuccess={() => {
                        setReviewingConflicts(false);
                        closeDetails();
                        setNotice("Reservation conflict resolved");
                      }}
                    />
                  )}
                </ConflictNotice>
              )}
              <DetailActions aria-label="Reservation management">
                {mode === "cancel" && canManage ? (
                  <CancelReservationDialog
                    busy={busy}
                    onClose={() => setOperation(undefined)}
                    onConfirm={() => changeStatus("cancel")}
                  />
                ) : (
                  <>
                    {selected.approval_status === "pending" && (
                      <>
                        <button
                          className="approve"
                          type="button"
                          disabled={!canManage || busy}
                          onClick={() =>
                            conflicts.length
                              ? setReviewingConflicts(true)
                              : changeStatus("approve")
                          }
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

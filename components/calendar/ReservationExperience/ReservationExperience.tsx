"use client";

import type { Amenity, SelectedTime } from "@/lib/bookingRequest";
import type { CalendarChef, CalendarReservation } from "@/types/reservations";
import type { ReservationContact } from "../ReservationForm/ReservationForm";
import { useCallback, useEffect, useRef, useState } from "react";
import { cancelBookingRequest } from "@/actions/reservations/cancelBookingRequest";
import { editChefReservation } from "@/actions/reservations/createBookingRequest";
import { AMENITIES } from "@/lib/bookingRequest";
import { AmenityPicker, AmenitySelection } from "../AmenityPicker";
import {
  CalendarControls,
  CalendarModeButton,
} from "../CalendarControls/styles";
import { CalendarKey } from "../CalendarKey/CalendarKey";
import { CalendarView } from "../CalendarView/CalendarView";
import { CancelReservationDialog } from "../CancelReservationDialog/CancelReservationDialog";
import { ReservationDetails } from "../ReservationDetails/ReservationDetails";
import { ReservationForm } from "../ReservationForm/ReservationForm";
import {
  Experience,
  Instruction,
  Notice,
  Page,
  PageHeader,
  Shell,
  Workspace,
} from "./styles";

export function ReservationExperience({
  reservations,
  contact,
  directory,
  conflictIds,
}: {
  directory: CalendarChef[];
  conflictIds: string[];
  reservations: CalendarReservation[];
  contact: ReservationContact;
}) {
  const validator = useRef<((time: SelectedTime) => boolean) | null>(null);
  const [editing, setEditing] = useState<CalendarReservation | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [selection, setSelection] = useState<SelectedTime | null>(null);
  const [eligible, setEligible] = useState<Amenity[]>([]);
  const updateEligible = useCallback((items: Amenity[]) => {
    setEligible(items);
    if (!items.length) setSelection(null);
  }, []);
  const [details, setDetails] = useState<CalendarReservation | null>(null);
  const [draft, setDraft] = useState({ title: "", numPeople: 1 });
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [revision, setRevision] = useState(0);
  const picker = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 4500);
    return () => clearTimeout(timer);
  }, [message]);
  const chooseTime = (time: SelectedTime) => {
    if (pending) return;
    if (!amenities.length) {
      setMessage("Choose the amenities you want to book, then select a time.");
      if (picker.current) picker.current.open = true;
      return;
    }
    setMessage("");
    setDetails(null);

    setSelection(time);
  };
  const close = () => {
    setEditing(null);
    setCancelling(false);
    setSelection(null);
    setDetails(null);
    setDraft({ title: "", numPeople: 1 });
    requestAnimationFrame(() =>
      picker.current?.querySelector("summary")?.focus(),
    );
  };
  const toggle = (amenity: Amenity) =>
    changeAmenities(amenities.filter(item => item !== amenity));
  const changeAmenities = (next: Amenity[]) => {
    if (pending) return;
    setAmenities(next);
    if (!next.length) setSelection(null);
    setDetails(null);
    setMessage("");
  };
  return (
    <Shell data-calendar-role="chef">
      <Page>
        <PageHeader>
          <h1>Open Test Kitchen Reservations</h1>
        </PageHeader>
        {message && <Notice role="status">{message}</Notice>}
        <Experience $editing={!!(selection || details)}>
          <Workspace aria-label="Kitchen availability">
            <CalendarView
              externalConflicts={conflictIds}
              validator={validator}
              draftBookingId={selection ? editing?.id : undefined}
              reservations={reservations}
              amenities={amenities}
              onSelectTime={amenities.length ? chooseTime : undefined}
              onEligibleChange={updateEligible}
              onNavigate={close}
              onChooseAmenities={() => {
                if (picker.current) {
                  picker.current.open = true;
                  picker.current.querySelector("summary")?.focus();
                }
              }}
              onUnavailable={setMessage}
              onViewReservation={reservation => {
                if (!pending) {
                  setSelection(null);
                  setEditing(null);
                  setDetails(reservation);
                }
              }}
              selection={selection}
              draft={draft}
              disabled={pending}
              revision={revision}
              controls={
                amenities.length ? (
                  // booking: change amenities here, or leave booking like the
                  // admin calendar's "Back to calendar"
                  <CalendarControls>
                    <AmenityPicker
                      amenities={amenities}
                      onChange={changeAmenities}
                      disabled={pending}
                      dropdownRef={picker}
                    />
                    <CalendarModeButton
                      $primary={false}
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        close();
                        changeAmenities([]);
                      }}
                    >
                      Back to calendar
                    </CalendarModeButton>
                  </CalendarControls>
                ) : (
                  <AmenityPicker
                    amenities={amenities}
                    onChange={changeAmenities}
                    disabled={pending}
                    chef
                    dropdownRef={picker}
                  />
                )
              }
              chips={
                <AmenitySelection
                  amenities={amenities}
                  onRemove={pending ? undefined : toggle}
                />
              }
            />
            <Instruction>
              {amenities.length
                ? "Drag on available time slots to create a reservation."
                : "Choose amenities, then drag to create a reservation."}
            </Instruction>
            <CalendarKey availability={amenities.length > 0} />
          </Workspace>
          {selection && (
            <ReservationForm
              selection={selection}
              directory={directory}
              validateTime={time => validator.current?.(time) ?? false}
              edit={
                editing
                  ? {
                      title: editing.title,
                      numPeople: editing.num_people,
                      additionalContacts: editing.additional_contacts,
                    }
                  : undefined
              }
              saveEdit={
                editing
                  ? request => editChefReservation(editing, request)
                  : undefined
              }
              editingTime
              partial={eligible.length < amenities.length}
              amenities={eligible}
              contact={contact}
              onPendingChange={setPending}
              onCancel={close}
              onSelectionChange={setSelection}
              onDraftChange={setDraft}
              onSuccess={() => {
                close();
                setRevision(v => v + 1);
                setMessage(
                  editing
                    ? "Reservation updated — pending approval"
                    : "Reservation requested — pending approval",
                );
              }}
            />
          )}
          {details && (
            <ReservationDetails
              onEdit={() => {
                setEditing(details);
                setSelection({
                  start: details.start_time,
                  end: details.end_time,
                });
                setAmenities(
                  AMENITIES.filter(a =>
                    details.amenities.includes(a.value),
                  ).map(a => a.value),
                );
                setDraft({
                  title: details.title,
                  numPeople: details.num_people,
                });
                setDetails(null);
              }}
              onCancel={() => setCancelling(true)}
              reservation={details}
              contact={contact}
              onClose={close}
            />
          )}
          {details && cancelling && (
            <CancelReservationDialog
              busy={pending}
              onClose={() => setCancelling(false)}
              onConfirm={async () => {
                setPending(true);
                try {
                  const result = await cancelBookingRequest(details.id);
                  if (result.error) setMessage(result.error);
                  else {
                    close();
                    setRevision(n => n + 1);
                    setMessage("Reservation cancelled");
                  }
                } finally {
                  setPending(false);
                  setCancelling(false);
                }
              }}
            />
          )}
        </Experience>
      </Page>
    </Shell>
  );
}

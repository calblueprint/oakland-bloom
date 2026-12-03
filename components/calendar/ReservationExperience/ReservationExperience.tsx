"use client";

import type { Amenity, SelectedTime } from "@/lib/bookingRequest";
import type { CalendarReservation } from "@/types/reservations";
import type { ReservationContact } from "../ReservationForm/ReservationForm";
import { useRef, useState } from "react";
import { nextRequestTime } from "@/lib/calendarTime";
import { AmenityPicker, AmenitySelection } from "../AmenityPicker";
import { CalendarView } from "../CalendarView/CalendarView";
import { ReservationDetails } from "../ReservationDetails/ReservationDetails";
import { ReservationForm } from "../ReservationForm/ReservationForm";
import {
  Experience,
  Instruction,
  Legend,
  LegendSwatch,
  Notice,
  Page,
  PageHeader,
  Shell,
  Workspace,
} from "./styles";

export function ReservationExperience({
  reservations,
  contact,
}: {
  reservations: CalendarReservation[];
  contact: ReservationContact;
}) {
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [selection, setSelection] = useState<SelectedTime | null>(null);
  const [manualTime, setManualTime] = useState(false);
  const [details, setDetails] = useState<CalendarReservation | null>(null);
  const [draft, setDraft] = useState({ title: "", numPeople: 1 });
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [revision, setRevision] = useState(0);
  const picker = useRef<HTMLDetailsElement>(null);
  const timeButton = useRef<HTMLButtonElement>(null);
  const chooseTime = (time: SelectedTime, manual = false) => {
    if (pending) return;
    if (!amenities.length) {
      setMessage("Choose the amenities you want to book, then select a time.");
      if (picker.current) picker.current.open = true;
      return;
    }
    setMessage("");
    setDetails(null);
    if (!selection || manual) setManualTime(manual);
    setSelection(time);
  };
  const close = () => {
    setSelection(null);
    setDetails(null);
    setDraft({ title: "", numPeople: 1 });
    requestAnimationFrame(() => timeButton.current?.focus());
  };
  const toggle = (amenity: Amenity) =>
    changeAmenities(amenities.filter(item => item !== amenity));
  const changeAmenities = (next: Amenity[]) => {
    if (pending) return;
    setAmenities(next);
    setSelection(null);
    setDetails(null);
    setDraft({ title: "", numPeople: 1 });
    setMessage("");
  };
  return (
    <Shell>
      <Page>
        <PageHeader>
          <h1>Open Test Kitchen Reservations</h1>
        </PageHeader>
        {message && <Notice role="status">{message}</Notice>}
        <Experience $editing={!!(selection || details)}>
          <Workspace aria-label="Kitchen availability">
            <CalendarView
              reservations={reservations}
              amenities={amenities}
              onSelectTime={chooseTime}
              onUnavailable={setMessage}
              onViewReservation={reservation => {
                if (!pending) {
                  setSelection(null);
                  setDetails(reservation);
                }
              }}
              selection={selection}
              draft={draft}
              disabled={pending}
              revision={revision}
              controls={
                <AmenityPicker
                  amenities={amenities}
                  onChange={changeAmenities}
                  disabled={pending}
                  dropdownRef={picker}
                />
              }
              chips={
                <AmenitySelection
                  amenities={amenities}
                  onRemove={pending ? undefined : toggle}
                />
              }
            />
            <Instruction>
              <button
                type="button"
                ref={timeButton}
                disabled={pending}
                onClick={() => chooseTime(nextRequestTime(), true)}
              >
                Enter a time instead
              </button>
            </Instruction>
            {amenities.length > 0 && (
              <Legend>
                <LegendSwatch $kind="available" />
                All selected available
                <LegendSwatch $kind="partial" />
                At least half available
                <LegendSwatch $kind="limited" />
                Fewer than half available
                <LegendSwatch $kind="unavailable" />
                Unavailable
              </Legend>
            )}
          </Workspace>
          {selection && (
            <ReservationForm
              selection={selection}
              editingTime={manualTime}
              onEditingTimeChange={setManualTime}
              amenities={amenities}
              contact={contact}
              onPendingChange={setPending}
              onCancel={close}
              onSelectionChange={setSelection}
              onDraftChange={setDraft}
              onSuccess={() => {
                close();
                setRevision(v => v + 1);
                setMessage(
                  "Reservation requested. It is pending approval and is not yet confirmed.",
                );
              }}
            />
          )}
          {details && (
            <ReservationDetails
              reservation={details}
              contact={contact}
              onClose={close}
            />
          )}
        </Experience>
      </Page>
    </Shell>
  );
}

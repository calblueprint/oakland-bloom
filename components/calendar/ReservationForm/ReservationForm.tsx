"use client";

import type {
  Amenity,
  BookingErrors,
  BookingRequest,
  BookingResult,
  SelectedTime,
} from "@/lib/bookingRequest";
import { useEffect, useRef, useState, useTransition } from "react";
import { createBookingRequest } from "@/actions/reservations/createBookingRequest";
import { AMENITIES } from "@/lib/bookingRequest";
import {
  calendarDateRangeLabel,
  calendarTimeRangeLabel,
  fromLocalInput,
  toLocalInput,
} from "@/lib/calendarTime";
import { AmenityChip } from "../AmenityChip/AmenityChip";
import { CalendarIcon } from "../CalendarIcon/CalendarIcon";
import {
  AddContactButton,
  AdditionalContact,
  CancelButton,
  ChefCounter,
  Contact,
  ContactAvatar,
  DateLine,
  EditableAmenities,
  EditTimeButton,
  FieldError,
  FieldLabel,
  IconButton,
  Note,
  Panel,
  PanelAmenities,
  PanelHeader,
  RequestButton,
  SubmitError,
  TimeInputs,
  Timezone,
  VisuallyHidden,
} from "./styles";

export type ReservationContact = { name: string; email: string };

export function ReservationForm({
  selection,
  edit,
  editingTime,
  onEditingTimeChange,
  amenities,
  contact,
  onCancel,
  onSuccess,
  onPendingChange,
  onSelectionChange,
  onDraftChange,
}: {
  selection: SelectedTime;
  edit?: {
    title: string;
    numPeople: number;
    additionalContacts: string[];
    save: (details: BookingRequest) => Promise<BookingResult>;
  };
  editingTime: boolean;
  onEditingTimeChange: (open: boolean) => void;
  amenities: Amenity[];
  contact: ReservationContact;
  onCancel: () => void;
  onSuccess: () => void;
  onPendingChange: (pending: boolean) => void;
  onSelectionChange?: (selection: SelectedTime) => void;
  onDraftChange?: (draft: { title: string; numPeople: number }) => void;
}) {
  const [title, setTitle] = useState(edit?.title ?? "");
  const [numPeople, setNumPeople] = useState(edit?.numPeople ?? 1);
  const [contacts, setContacts] = useState(edit?.additionalContacts ?? []);
  const [editableAmenities, setEditableAmenities] = useState(amenities);
  const selectedAmenities = edit ? editableAmenities : amenities;
  const selectionKey = `${selection.start}/${selection.end}`;
  const [editedRange, setEditedRange] = useState<{
    key: string;
    start: string;
    end: string;
  } | null>(null);
  const start =
    editedRange?.key === selectionKey
      ? editedRange.start
      : toLocalInput(selection.start);
  const end =
    editedRange?.key === selectionKey
      ? editedRange.end
      : toLocalInput(selection.end);
  const [fields, setFields] = useState<BookingErrors>({});
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const requestId = useRef<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    heading.current?.focus();
    heading.current?.scrollIntoView({ block: "nearest" });
  }, []);
  useEffect(() => {
    requestId.current = null;
  }, [selection.start, selection.end]);

  const commitTime = () => {
    if (!onSelectionChange) return;
    try {
      const range = { start: fromLocalInput(start), end: fromLocalInput(end) };
      if (Date.parse(range.end) > Date.parse(range.start))
        onSelectionChange(range);
    } catch {
      // Incomplete or ambiguous edits stay in the form for validation.
    }
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    let range: SelectedTime;
    try {
      range = {
        start:
          edit && start === toLocalInput(selection.start)
            ? selection.start
            : fromLocalInput(start),
        end:
          edit && end === toLocalInput(selection.end)
            ? selection.end
            : fromLocalInput(end),
      };
    } catch {
      onEditingTimeChange(true);
      setFields({
        time: "Choose an unambiguous Los Angeles time. This time may fall in a daylight-saving change.",
      });
      return;
    }
    const id = (requestId.current ??= crypto.randomUUID());
    setError("");
    setFields({});
    onPendingChange(true);
    startTransition(async () => {
      try {
        const save = edit?.save ?? createBookingRequest;
        const result = await save({
          ...range,
          requestId: id,
          title,
          numPeople,
          amenities: selectedAmenities,
          additionalContacts: contacts,
        });
        if (result.error) {
          setError(result.error);
          setFields(result.fields ?? {});
          if (result.fields?.time) onEditingTimeChange(true);
          requestAnimationFrame(() => errorRef.current?.focus());
        } else onSuccess();
      } catch {
        // Keep the same ID when the response is lost, so retrying is idempotent.
        setError(
          "Could not reach the server. Your details are preserved. Please retry.",
        );
      } finally {
        onPendingChange(false);
      }
    });
  };
  let displayStart = selection.start;
  let displayEnd = selection.end;
  try {
    displayStart = fromLocalInput(start);
    displayEnd = fromLocalInput(end);
  } catch {
    // Keep a readable summary while a native date input is incomplete.
  }
  const dateLabel = calendarDateRangeLabel(displayStart, displayEnd);

  return (
    <Panel
      aria-labelledby="reservation-form-heading"
      onKeyDown={e => {
        if (e.key === "Escape" && !pending) onCancel();
      }}
    >
      <PanelHeader>
        <h2 id="reservation-form-heading" ref={heading} tabIndex={-1}>
          {edit ? "Edit Reservation" : "New Reservation"}
        </h2>
        <IconButton
          type="button"
          aria-label="Close reservation form"
          onClick={onCancel}
          disabled={pending}
        >
          <CalendarIcon name="close" />
        </IconButton>
      </PanelHeader>
      <form onSubmit={submit}>
        <fieldset disabled={pending}>
          <VisuallyHidden as="legend">Reservation details</VisuallyHidden>
          <DateLine as="div">
            <CalendarIcon name="date" />
            <span>{dateLabel}</span>
          </DateLine>
          <EditTimeButton
            type="button"
            aria-label="Edit reservation date and time"
            aria-expanded={editingTime}
            aria-controls="reservation-time-inputs"
            onClick={() => onEditingTimeChange(!editingTime)}
          >
            <CalendarIcon name="time" />
            <span>{calendarTimeRangeLabel(displayStart, displayEnd)}</span>
            <CalendarIcon name="chevron" />
          </EditTimeButton>
          <div id="reservation-time-inputs" hidden={!editingTime}>
            <Timezone>All times in America/Los_Angeles</Timezone>
            <TimeInputs>
              <label>
                Start date and time
                <input
                  type="datetime-local"
                  required
                  disabled={!editingTime}
                  value={start}
                  onBlur={commitTime}
                  onChange={e => {
                    setEditedRange({
                      key: selectionKey,
                      start: e.target.value,
                      end,
                    });
                    requestId.current = null;
                  }}
                  aria-invalid={!!fields.time}
                  aria-describedby={
                    fields.time ? "reservation-time-error" : undefined
                  }
                />
              </label>
              <label>
                End date and time
                <input
                  type="datetime-local"
                  required
                  disabled={!editingTime}
                  value={end}
                  onBlur={commitTime}
                  onChange={e => {
                    setEditedRange({
                      key: selectionKey,
                      start,
                      end: e.target.value,
                    });
                    requestId.current = null;
                  }}
                  aria-invalid={!!fields.time}
                  aria-describedby={
                    fields.time ? "reservation-time-error" : undefined
                  }
                />
              </label>
            </TimeInputs>
            {!edit && (
              <Note>
                Enter a date and time or drag your draft up or down. Use its
                edges to change the duration.
              </Note>
            )}
          </div>
          {fields.time && (
            <FieldError id="reservation-time-error">{fields.time}</FieldError>
          )}
          <hr />
          <label htmlFor="reservation-title">Reservation Title</label>
          <input
            id="reservation-title"
            placeholder="Pasta Making Practice"
            value={title}
            onChange={e => {
              setTitle(e.target.value);
              onDraftChange?.({ title: e.target.value, numPeople });
              requestId.current = null;
            }}
            required
            maxLength={120}
            aria-invalid={!!fields.title}
            aria-describedby={
              fields.title ? "reservation-title-error" : undefined
            }
          />
          {fields.title && (
            <FieldError id="reservation-title-error">{fields.title}</FieldError>
          )}
          <label htmlFor="reservation-chefs">Number of Chefs</label>
          <ChefCounter>
            <button
              type="button"
              aria-label="Fewer chefs"
              disabled={numPeople <= 1}
              onClick={() => {
                setNumPeople(n => n - 1);
                onDraftChange?.({ title, numPeople: numPeople - 1 });
                requestId.current = null;
              }}
            >
              <CalendarIcon name="decrement" />
            </button>
            <input
              id="reservation-chefs"
              type="number"
              min={1}
              max={2147483647}
              step={1}
              required
              value={Number.isNaN(numPeople) ? "" : numPeople}
              onChange={e => {
                setNumPeople(e.target.valueAsNumber);
                onDraftChange?.({ title, numPeople: e.target.valueAsNumber });
                requestId.current = null;
              }}
              aria-invalid={!!fields.numPeople}
            />
            <button
              type="button"
              aria-label="More chefs"
              disabled={numPeople >= 2147483647 || !Number.isInteger(numPeople)}
              onClick={() => {
                setNumPeople(n => n + 1);
                onDraftChange?.({ title, numPeople: numPeople + 1 });
                requestId.current = null;
              }}
            >
              <CalendarIcon name="increment" />
            </button>
          </ChefCounter>
          {fields.numPeople && <FieldError>{fields.numPeople}</FieldError>}
          {edit ? (
            <EditableAmenities>
              <legend>Amenities</legend>
              {AMENITIES.map(({ value, label }) => (
                <label key={value}>
                  <input
                    type="checkbox"
                    checked={editableAmenities.includes(value)}
                    onChange={event =>
                      setEditableAmenities(current =>
                        event.target.checked
                          ? [...current, value]
                          : current.filter(amenity => amenity !== value),
                      )
                    }
                  />
                  {label}
                </label>
              ))}
            </EditableAmenities>
          ) : (
            <>
              <FieldLabel>Amenities</FieldLabel>
              <PanelAmenities>
                {amenities.map(a => (
                  <AmenityChip key={a} amenity={a} />
                ))}
              </PanelAmenities>
            </>
          )}
          {!selectedAmenities.length && (
            <FieldError>
              {edit
                ? "Choose at least one amenity."
                : "Choose an amenity above the calendar."}
            </FieldError>
          )}
          {fields.amenities && <FieldError>{fields.amenities}</FieldError>}
          <hr />
          <FieldLabel>Contact Information</FieldLabel>
          <Contact>
            <ContactAvatar aria-hidden="true">
              {contact.name
                .split(/\s+/)
                .map(n => n[0])
                .slice(0, 2)
                .join("")}
            </ContactAvatar>
            <div>
              <p>
                {contact.name}
                {!edit && " (You)"}
              </p>
              <p>{contact.email}</p>
            </div>
          </Contact>
          {contacts.map((email, i) => (
            <AdditionalContact key={i}>
              <VisuallyHidden as="label" htmlFor={`additional-contact-${i}`}>
                Additional contact {i + 1}
              </VisuallyHidden>
              <input
                id={`additional-contact-${i}`}
                type="email"
                autoComplete="email"
                placeholder="Email address"
                required
                maxLength={254}
                value={email}
                onChange={e => {
                  setContacts(list =>
                    list.map((v, j) => (j === i ? e.target.value : v)),
                  );
                  requestId.current = null;
                }}
                aria-invalid={!!fields.additionalContacts}
              />
              <IconButton
                type="button"
                aria-label={`Remove contact ${i + 1}`}
                onClick={() => {
                  setContacts(list => list.filter((_, j) => j !== i));
                  requestId.current = null;
                }}
              >
                <CalendarIcon name="close" />
              </IconButton>
            </AdditionalContact>
          ))}
          <AddContactButton
            type="button"
            disabled={contacts.length >= 10}
            onClick={() => {
              setContacts(list => [...list, ""]);
              requestId.current = null;
            }}
          >
            <CalendarIcon name="addContact" />
            Add another contact
          </AddContactButton>
          {fields.additionalContacts && (
            <FieldError>{fields.additionalContacts}</FieldError>
          )}
          {!edit && (
            <>
              <Note>
                Additional contacts are saved with your request. No emails are
                sent.
              </Note>
              <hr />
              <Note>
                Requests are pending until approved. Pending requests may
                overlap.
              </Note>
            </>
          )}
        </fieldset>
        {error && (
          <SubmitError role="alert" tabIndex={-1} ref={errorRef}>
            {error}
          </SubmitError>
        )}
        <RequestButton
          type="submit"
          disabled={pending || !selectedAmenities.length}
        >
          {pending ? "Saving…" : edit ? "Save Changes" : "Request Reservation"}
        </RequestButton>
        <CancelButton type="button" onClick={onCancel} disabled={pending}>
          {edit ? "Discard Changes" : "Cancel"}
        </CancelButton>
      </form>
    </Panel>
  );
}

"use client";

import type { Amenity, SelectedTime } from "@/lib/bookingRequest";
import type { CalendarReservation, OccupiedPeriod } from "@/types/reservations";
import type {
  CalendarRef,
  DateSelectInfo,
  EventInput,
  EventSourceFuncInfo,
} from "@fullcalendar/react";
import type { KeyboardEvent, ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Calendar } from "@fullcalendar/react";
import interactionPlugin from "@fullcalendar/react/interaction";
import themePlugin from "@fullcalendar/react/themes/monarch";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import { availabilityEvents } from "@/lib/calendarAvailability";
import {
  CALENDAR_TIME_ZONE,
  calendarTimeRangeLabel,
  formatCalendarDate,
} from "@/lib/calendarTime";
import { reservationsToCalendarEvents } from "@/lib/reservationsToCalendarEvents";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/monarch/theme.css";
import COLORS from "@/styles/colors";
import { CalendarIcon } from "../CalendarIcon/CalendarIcon";
import {
  ArrowButton,
  AvailabilityMessage,
  CalendarContainer,
  ControlRow,
  DatePicker,
  DayHeading,
  DayNumber,
  EventContent,
  EventStatus,
  Navigation,
  TodayButton,
  Weekday,
} from "./styles";

const calendarPlugins = [themePlugin, timeGridPlugin, interactionPlugin];

// Display reservations and shared availability in a responsive calendar.
export function CalendarView<T extends CalendarReservation>({
  reservations,
  amenities,
  admin = false,
  selectedId,
  onSelectTime,
  onUnavailable,
  disabled = false,
  revision = 0,
  selection,
  draft,
  draftBookingId,
  conflictsById,
  availabilityAmenities,
  onViewReservation,
  controls,
  chips,
}: {
  reservations: T[];
  admin?: boolean;
  selectedId?: string;
  amenities: Amenity[];
  onSelectTime?: (selection: SelectedTime) => void;
  onUnavailable?: (message: string) => void;
  disabled?: boolean;
  revision?: number;
  selection?: SelectedTime | null;
  draftBookingId?: string;
  conflictsById?: ReadonlyMap<string, readonly T[]>;
  availabilityAmenities?: Amenity[];
  draft?: { title: string; numPeople: number };
  onViewReservation: (reservation: T) => void;
  controls: ReactNode;
  chips: ReactNode;
}) {
  const calendarRef = useRef<CalendarRef>(null);
  const [isMobile, setIsMobile] = useState<boolean | null>(null);
  const [availabilityError, setAvailabilityError] = useState(false);
  const [title, setTitle] = useState("");
  const navigate = (direction: "prev" | "next" | "today") => {
    const api = calendarRef.current?.getApi();
    if (!api) return;
    api[direction]();
    setTitle(api.view.title);
  };
  const bookableEvents = useMemo(
    () => [
      ...reservationsToCalendarEvents(
        reservations.filter(
          booking =>
            booking.id !== draftBookingId &&
            (!amenities.length ||
              amenities.some(amenity => booking.amenities.includes(amenity))),
        ),
      ).map(event =>
        admin &&
        availabilityAmenities &&
        event.extendedProps?.approvalStatus === "approved"
          ? {
              ...event,
              color: COLORS.adminCalendarBooking,
              contrastColor: COLORS.white,
            }
          : event,
      ),
      ...(selection && draft
        ? [
            {
              id: "draft",
              title: draft.title || "New Reservation",
              start: selection.start,
              end: selection.end,
              color: COLORS.calendarDraftFill,
              contrastColor: COLORS.accent,
              editable: !disabled,
              extendedProps: {
                approvalStatus: "draft",
                numPeople: draft.numPeople,
              },
            } satisfies EventInput,
          ]
        : []),
    ],
    [
      reservations,
      amenities,
      selection,
      draft,
      disabled,
      draftBookingId,
      admin,
      availabilityAmenities,
    ],
  );

  // Refetch on navigation or filter change; never reuse another chef's availability.
  const fetchOccupied = useCallback(
    async (range: EventSourceFuncInfo) => {
      if (admin) {
        return availabilityEvents(
          range.startStr,
          range.endStr,
          availabilityAmenities ?? [],
          reservations.filter(booking => booking.id !== draftBookingId),
          [],
        );
      }
      const query = new URLSearchParams({
        start: range.startStr,
        end: range.endStr,
      });
      const response = await fetch(`/api/calendar/occupied?${query}`, {
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Unable to load availability.");
      const periods: OccupiedPeriod[] = await response.json();
      setAvailabilityError(false);
      return availabilityEvents(
        range.startStr,
        range.endStr,
        amenities,
        reservations,
        periods,
      );
    },
    [admin, amenities, availabilityAmenities, draftBookingId, reservations],
  );
  // FullCalendar uses source object identity. Editing a draft must not refetch availability.
  const occupiedSource = useMemo(
    () => ({ id: "occupied", events: fetchOccupied }),
    [fetchOccupied],
  );
  const eventSources = useMemo(
    () => [
      { id: "reservations", events: bookableEvents },
      ...((admin ? availabilityAmenities?.length : amenities.length)
        ? [occupiedSource]
        : []),
    ],
    [
      bookableEvents,
      occupiedSource,
      admin,
      amenities.length,
      availabilityAmenities,
    ],
  );
  const selectTime = (time: SelectedTime) => {
    if (disabled || !onSelectTime) return false;

    const start = Date.parse(time.start);
    const end = Date.parse(time.end);
    const amenityKey = (availabilityAmenities ?? amenities).join(",");
    const blocked = calendarRef.current
      ?.getApi()
      .getEvents()
      .some(
        event =>
          event.display === "background" &&
          event.extendedProps.amenityKey === amenityKey &&
          event.extendedProps.free < event.extendedProps.total &&
          event.start &&
          event.end &&
          event.start.getTime() < end &&
          event.end.getTime() > start,
      );
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
      return false;
    if (start <= Date.now()) {
      onUnavailable?.("Choose a time in the future.");
      return false;
    }
    if (blocked) {
      onUnavailable?.(
        "Choose a time when all selected amenities are available.",
      );
      return false;
    }

    onSelectTime(time);
    return true;
  };
  const moveDraft = ({
    event,
    revert,
  }: {
    event: { id: string; startStr: string; endStr: string };
    revert: () => void;
  }) => {
    if (
      event.id !== "draft" ||
      !selectTime({ start: event.startStr, end: event.endStr })
    ) {
      revert();
    }
  };
  const handleEventKey = (key: KeyboardEvent<HTMLDivElement>) => {
    if (disabled || !(key.target instanceof HTMLElement)) return;
    const id = key.target.closest<HTMLElement>("[data-reservation-id]")?.dataset
      .reservationId;
    if (id === "draft" && (key.key === "ArrowUp" || key.key === "ArrowDown")) {
      const event = calendarRef.current?.getApi().getEventById(id);
      if (!event?.start || !event.end) return;
      key.preventDefault();
      const offset = key.key === "ArrowUp" ? -1800000 : 1800000;
      selectTime({
        start: new Date(event.start.getTime() + offset).toISOString(),
        end: new Date(event.end.getTime() + offset).toISOString(),
      });
    } else if (id && (key.key === "Enter" || key.key === " ")) {
      const booking = reservations.find(item => item.id === id);
      if (!booking) return;
      key.preventDefault();
      onViewReservation(booking);
    }
  };
  const handleSelect = (range: DateSelectInfo) => {
    selectTime({ start: range.startStr, end: range.endStr });
    calendarRef.current?.getApi().unselect();
  };

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 768px)");
    const updateLayout = () => setIsMobile(!mediaQuery.matches);
    updateLayout();
    mediaQuery.addEventListener("change", updateLayout);
    return () => mediaQuery.removeEventListener("change", updateLayout);
  }, []);
  useEffect(() => {
    if (isMobile === null) return;
    const frame = requestAnimationFrame(() => {
      const api = calendarRef.current?.getApi();
      if (!api) return;
      api.changeView(isMobile ? "timeGridThreeDay" : "timeGridWeek");
      setTitle(api.view.title);
    });
    return () => cancelAnimationFrame(frame);
  }, [isMobile]);
  const adminDraftStart = admin ? selection?.start : undefined;
  useEffect(() => {
    if (!adminDraftStart) return;
    const api = calendarRef.current?.getApi();
    if (!api) return;
    const start = new Date(adminDraftStart);
    if (start < api.view.activeStart || start >= api.view.activeEnd) {
      api.gotoDate(start);
      setTitle(api.view.title);
    }
  }, [adminDraftStart]);

  useEffect(() => {
    calendarRef.current?.getApi().unselect();
  }, [amenities, revision, selection]);
  useEffect(() => {
    if (revision) calendarRef.current?.getApi().refetchEvents();
  }, [revision]);

  return (
    <>
      <ControlRow>
        {controls}
        <Navigation aria-label="Calendar dates">
          <DatePicker>
            <span aria-live="polite">{title}</span>
            <CalendarIcon name="chevron" />
            <input
              type="date"
              aria-label="Go to date"
              onChange={e => {
                if (!e.target.value) return;
                const api = calendarRef.current?.getApi();
                api?.gotoDate(e.target.value);
                if (api) setTitle(api.view.title);
              }}
            />
          </DatePicker>
          <TodayButton type="button" onClick={() => navigate("today")}>
            Today
          </TodayButton>
          <ArrowButton
            type="button"
            aria-label="Previous dates"
            onClick={() => navigate("prev")}
          >
            <CalendarIcon name="previous" />
          </ArrowButton>
          <ArrowButton
            type="button"
            aria-label="Next dates"
            onClick={() => navigate("next")}
          >
            <CalendarIcon name="next" />
          </ArrowButton>
        </Navigation>
      </ControlRow>
      {chips}
      {availabilityError && amenities.length > 0 && (
        <AvailabilityMessage role="alert">
          Other chefs’ availability could not be loaded. Empty times are not
          confirmed available.
          <button
            type="button"
            onClick={() => calendarRef.current?.getApi().refetchEvents()}
          >
            Retry
          </button>
        </AvailabilityMessage>
      )}
      <CalendarContainer
        aria-busy={isMobile === null}
        onKeyDown={handleEventKey}
      >
        {isMobile !== null && (
          <Calendar
            ref={calendarRef}
            class="calendar-grid"
            colorScheme="light"
            eventSources={eventSources}
            eventSourceFailure={() => setAvailabilityError(true)}
            timeZone={CALENDAR_TIME_ZONE}
            eventTimeFormat={{
              hour: "numeric",
              minute: "2-digit",
              hour12: true,
            }}
            displayEventEnd={true}
            firstDay={1}
            allDaySlot={false}
            slotMinTime="09:00:00"
            slotMaxTime="18:00:00"
            scrollTime="09:00:00"
            slotDuration="00:30:00"
            slotEventOverlap={admin ? false : undefined}
            slotMinHeight={27}
            slotHeaderInterval="01:00:00"
            slotHeaderFormat={{ hour: "numeric", hour12: true }}
            slotHeaderContent={({ text }) => text.replace(/\s*(AM|PM)/, " $1")}
            slotLaneClass="calendar-time-slot"
            slotHeaderClass="calendar-time-label"
            slotHeaderInnerClass="calendar-time-label-inner"
            backgroundEventClass="availability-cell"
            eventClass={({ event }) =>
              [
                "reservation-block",
                `reservation-block--${event.extendedProps.approvalStatus}`,
                admin && "reservation-block--admin",
                admin &&
                  availabilityAmenities &&
                  "reservation-block--admin-editing",
                event.id === selectedId && "reservation-block--selected",
              ]
                .filter(Boolean)
                .join(" ")
            }
            columnEventInnerClass="reservation-event-label"
            eventContent={({ event, timeText }) => (
              <EventContent>
                <strong>{event.title}</strong>
                {event.extendedProps.approvalStatus === "pending" &&
                  conflictsById?.has(event.id) && (
                    <span
                      className="reservation-conflict"
                      aria-label="Competing reservation"
                      title="Competing reservation"
                    >
                      !
                    </span>
                  )}
                <span className="event-time">{timeText}</span>
                <span className="event-chef-count">
                  {event.extendedProps.numPeople}{" "}
                  {event.extendedProps.numPeople === 1 ? "chef" : "chefs"}
                </span>
                {event.id !== "draft" &&
                  (!admin ||
                    event.extendedProps.approvalStatus !== "approved") && (
                    <EventStatus className="event-status">
                      {event.extendedProps.approvalStatus}
                    </EventStatus>
                  )}
              </EventContent>
            )}
            plugins={calendarPlugins}
            selectable={!!onSelectTime && !disabled}
            dateClick={info => {
              if (!disabled && !info.allDay)
                selectTime({
                  start: info.dateStr,
                  end: new Date(info.date.getTime() + 30 * 60000).toISOString(),
                });
            }}
            eventClick={({ event }) => {
              const booking = reservations.find(b => b.id === event.id);
              if (booking && !disabled) onViewReservation(booking);
            }}
            eventDrop={moveDraft}
            eventResize={moveDraft}
            eventResizableFromStart={true}
            eventDidMount={({ event, el }) => {
              el.tabIndex = 0;
              el.dataset.reservationId = event.id;
              el.setAttribute("role", "button");
              if (event.id === "draft") {
                el.setAttribute(
                  "aria-label",
                  "Move draft reservation. Use up and down arrow keys to change the time.",
                );
              } else {
                const time = calendarTimeRangeLabel(
                  event.startStr,
                  event.endStr,
                );
                const count = event.extendedProps.numPeople;
                const status = event.extendedProps.approvalStatus;
                const summary = `${event.title}, ${time}, ${count} ${count === 1 ? "chef" : "chefs"}, ${status}${event.extendedProps.approvalStatus === "pending" && conflictsById?.has(event.id) ? ", competing reservation" : ""}`;
                el.title = summary;
                el.setAttribute("aria-label", `View ${summary}`);
              }
            }}
            backgroundEventDidMount={({ event, el }) => {
              el.title = `${event.extendedProps.free} of ${event.extendedProps.total} selected amenities available`;
              el.setAttribute("aria-label", el.title);
            }}
            selectLongPressDelay={400}
            selectMirror={true}
            select={handleSelect}
            unselectAuto={false}
            views={{
              timeGridThreeDay: { type: "timeGrid", duration: { days: 3 } },
            }}
            headerToolbar={false}
            initialView={isMobile ? "timeGridThreeDay" : "timeGridWeek"}
            titleFormat={{ month: "short", day: "numeric", year: "numeric" }}
            tableClass="calendar-table"
            tableHeaderClass="calendar-header"
            slotHeaderDividerClass="calendar-axis-divider"
            dayHeaderClass="calendar-day-cell"
            dayLaneClass="calendar-day-lane"
            dayHeaderContent={({ date, isToday }) => (
              <DayHeading>
                <Weekday $today={isToday}>
                  {formatCalendarDate(date, { weekday: "short" })}
                </Weekday>
                <DayNumber $today={isToday}>
                  {formatCalendarDate(date, { day: "numeric" })}
                </DayNumber>
              </DayHeading>
            )}
            height="auto"
          />
        )}
      </CalendarContainer>
    </>
  );
}

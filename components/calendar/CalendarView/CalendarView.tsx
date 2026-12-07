"use client";

import type { Amenity, SelectedTime } from "@/lib/bookingRequest";
import type {
  AdminCalendarReservation,
  CalendarReservation,
  OccupiedPeriod,
} from "@/types/reservations";
import type { PointerEvent, ReactNode } from "react";
import {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Temporal } from "temporal-polyfill";
import { AMENITIES } from "@/lib/bookingRequest";
import { calendarLanes } from "@/lib/calendarLanes";
import {
  CALENDAR_TIME_ZONE,
  calendarTimeRangeLabel,
  PAST_TIME_MESSAGE,
  startsInPast,
} from "@/lib/calendarTime";
import { groupCompetingReservations } from "@/lib/competingReservations";
import { CalendarIcon } from "../CalendarIcon/CalendarIcon";
import {
  ArrowButton,
  ControlRow,
  DateRangeButton,
  Navigation,
  TodayButton,
} from "./styles";
import css from "./week.module.css";

const resources = AMENITIES.map(a => a.value);
const halfHour = 1800000;
const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));
type Span = { day: number; start: number; end: number };
function owner(r: CalendarReservation) {
  return (r as AdminCalendarReservation).chef?.name;
}
function monday(date: Temporal.PlainDate) {
  return date.subtract({ days: date.dayOfWeek - 1 }).toString();
}
type CalendarProps<T extends CalendarReservation> = {
  validator?: React.RefObject<((time: SelectedTime) => boolean) | null>;
  externalConflicts?: string[];
  reservations: T[];
  amenities: Amenity[];
  admin?: boolean;
  onSelectTime?: (time: SelectedTime) => void;
  onUnavailable?: (message: string) => void;
  disabled?: boolean;
  revision?: number;
  selection?: SelectedTime | null;
  draft?: { title: string; numPeople: number };
  draftBookingId?: string;
  adminBooking?: boolean;
  onViewReservation: (r: T) => void;
  controls: ReactNode;
  chips: ReactNode;
  onNavigate?: () => void;
  onChooseAmenities?: () => void;
  onEligibleChange?: (resources: Amenity[]) => void;
  selectedId?: string;
  conflictsById?: ReadonlyMap<string, readonly T[]>;
};

const subscribeToHydration = () => () => {};
export function CalendarView<T extends CalendarReservation>(
  props: CalendarProps<T>,
) {
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
  return hydrated ? <CalendarWeek {...props} /> : null;
}
function CalendarWeek<T extends CalendarReservation>({
  reservations,
  amenities,
  admin = false,
  onSelectTime,
  onUnavailable,
  disabled = false,
  revision = 0,
  selection,
  draft,
  draftBookingId,
  adminBooking = false,
  conflictsById,
  onViewReservation,
  controls,
  chips,
  onNavigate,
  onChooseAmenities,
  onEligibleChange,
  selectedId,
  validator,
  externalConflicts,
}: CalendarProps<T>) {
  const [week, setWeek] = useState(() => monday(Temporal.Now.plainDateISO())),
    [datePicker, setDatePicker] = useState(false),
    [picked, setPicked] = useState(week);
  const [width, setWidth] = useState(886),
    grid = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{
    day: number;
    slot: number;
    x: number;
    y: number;
  } | null>(null);
  const [preview, setPreview] = useState<Span | null>(null);
  const drag = useRef<{
    origin: Span;
    current: Span;
    move: boolean;
    y: number;
    required: Amenity[];
  } | null>(null);
  const [stack, setStack] = useState<T[]>([]),
    dialog = useRef<HTMLDialogElement>(null);
  const [occupied, setOccupied] = useState<{
      week: string;
      revision: number;
      periods: OccupiedPeriod[];
    } | null>(null),
    [failed, setFailed] = useState(false),
    [retry, setRetry] = useState(0);
  const booking = !admin || adminBooking;
  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) =>
        Temporal.PlainDate.from(week).add({ days: i }),
      ),
    [week],
  );
  const mornings = useMemo(
    () =>
      days.map(
        day =>
          day.toZonedDateTime({
            timeZone: CALENDAR_TIME_ZONE,
            plainTime: "09:00",
          }).epochMilliseconds,
      ),
    [days],
  );
  useEffect(() => {
    const el = grid.current;
    if (!el) return;
    const obs = new ResizeObserver(() => setWidth(el.clientWidth));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  useEffect(() => {
    if (admin || !amenities.length) return;
    const controller = new AbortController();
    const query = new URLSearchParams({
      start: new Date(mornings[0]).toISOString(),
      end: new Date(mornings[6] + 18 * halfHour).toISOString(),
    });

    fetch("/api/calendar/occupied?" + query, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async r => {
        if (!r.ok) throw Error();
        const periods = await r.json();
        if (!controller.signal.aborted) {
          setFailed(false);
          setOccupied({ week, periods, revision });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setFailed(true);
          setOccupied(null);
        }
      });
    return () => controller.abort();
  }, [admin, amenities.length, mornings, revision, retry, week]);
  const active = useMemo(
    () =>
      reservations.filter(r =>
        ["approved", "pending"].includes(r.approval_status),
      ),
    [reservations],
  );
  const conflicts = useMemo(
    () => conflictsById ?? groupCompetingReservations(active),
    [conflictsById, active],
  );
  const visible = active.filter(
    r =>
      r.id !== draftBookingId &&
      (!admin ||
        !amenities.length ||
        amenities.some(a => r.amenities.includes(a))),
  );
  const cells = useMemo(
    () =>
      mornings.map(morning =>
        Array.from({ length: 18 }, (_, s) => {
          const start = morning + s * halfHour,
            end = start + halfHour;
          const overlaps = (r: { start_time: string; end_time: string }) =>
            Date.parse(r.start_time) < end && Date.parse(r.end_time) > start;
          const records = active.filter(overlaps);
          return resources.filter(
            a =>
              !records.some(
                r => r.id !== draftBookingId && r.amenities.includes(a),
              ) &&
              !(
                occupied?.week === week &&
                occupied.periods.some(r => r.amenity === a && overlaps(r))
              ),
          );
        }),
      ),
    [active, mornings, draftBookingId, occupied, week],
  );
  const ready =
    admin || (occupied?.week === week && occupied.revision === revision);
  const spanInPast = (span: Span) =>
    startsInPast(mornings[span.day] + span.start * halfHour);
  // amenities free for the whole span. none for a span that has started
  function eligible(span: Span) {
    if (spanInPast(span)) return [];
    return amenities.filter(a =>
      cells[span.day]
        .slice(span.start, span.end)
        .every(list => list.includes(a)),
    );
  }
  const selectedDay = selection
    ? mornings.findIndex(
        m =>
          Date.parse(selection.start) >= m &&
          Date.parse(selection.start) < m + 18 * halfHour,
      )
    : -1;
  const selected =
    selection && selectedDay >= 0
      ? {
          day: selectedDay,
          start:
            (Date.parse(selection.start) - mornings[selectedDay]) / halfHour,
          end: (Date.parse(selection.end) - mornings[selectedDay]) / halfHour,
        }
      : null;
  const chosen = selected && ready ? eligible(selected) : [];
  useImperativeHandle(validator, () => (time: SelectedTime) => {
    if (!selected || !ready) return false;
    const start = (Date.parse(time.start) - mornings[selected.day]) / halfHour,
      end = (Date.parse(time.end) - mornings[selected.day]) / halfHour;
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      start >= end ||
      end > 18
    )
      return false;
    const available = eligible({ ...selected, start, end });
    return chosen.length > 0 && chosen.every(a => available.includes(a));
  });
  const chosenKey = chosen.join(",");
  useEffect(() => {
    if (selection && ready)
      onEligibleChange?.(chosenKey ? (chosenKey.split(",") as Amenity[]) : []);
  }, [chosenKey, selection, ready, onEligibleChange]);
  function navigate(date: Temporal.PlainDate) {
    onNavigate?.();
    drag.current = null;
    setPreview(null);
    setHover(null);
    setStack([]);
    setDatePicker(false);
    setWeek(monday(date));
  }
  function commit(span: Span) {
    onSelectTime?.({
      start: new Date(mornings[span.day] + span.start * halfHour).toISOString(),
      end: new Date(mornings[span.day] + span.end * halfHour).toISOString(),
    });
  }
  function begin(
    day: number,
    slot: number,
    e?: PointerEvent<HTMLButtonElement>,
  ) {
    if (disabled) return;
    if (!booking) {
      const first = visible.find(
        r =>
          Date.parse(r.start_time) < mornings[day] + (slot + 1) * halfHour &&
          Date.parse(r.end_time) > mornings[day] + slot * halfHour,
      );
      if (first) onViewReservation(first);
      return;
    }
    if (!amenities.length) {
      e?.preventDefault();
      onChooseAmenities?.();
      onUnavailable?.("Select amenities first");
      return;
    }
    if (!ready) {
      onUnavailable?.("Kitchen availability is still loading.");
      return;
    }
    const span = { day, start: slot, end: slot + 1 };
    if (spanInPast(span)) {
      onUnavailable?.(PAST_TIME_MESSAGE);
      return;
    }
    if (!eligible(span).length) {
      onUnavailable?.(
        e
          ? "These amenities are unavailable at this time. Select a green time slot."
          : "This time is unavailable",
      );
      return;
    }
    if (!e) {
      commit(span);
      return;
    }
    drag.current = {
      origin: span,
      current: span,
      move: false,
      y: e.clientY,
      required: [],
    };
    grid.current?.setPointerCapture(e.pointerId);
    setPreview(span);
    setHover(null);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current;
    if (!gesture || !grid.current) return;
    const rect = grid.current.getBoundingClientRect(),
      { origin } = gesture;
    const step = rect.height / 18;
    if (gesture.move) {
      const duration = origin.end - origin.start,
        start = clamp(
          origin.start + Math.round((e.clientY - gesture.y) / step),
          0,
          18 - duration,
        );
      const next = { ...origin, start, end: start + duration };
      if (gesture.required.every(a => eligible(next).includes(a))) {
        if (gesture.current.start !== start) commit(next);
        gesture.current = next;
      } else
        onUnavailable?.(
          spanInPast(next)
            ? PAST_TIME_MESSAGE
            : "Your selected amenities are unavailable for that time.",
        );
      return;
    }
    const slot = clamp(Math.floor((e.clientY - rect.top) / step), 0, 17);
    let next = origin;
    for (
      let i = origin.start;
      i !== slot + Math.sign(slot - origin.start);
      i += Math.sign(slot - origin.start)
    ) {
      const attempt = {
        day: origin.day,
        start: Math.min(origin.start, i),
        end: Math.max(origin.start, i) + 1,
      };
      if (!eligible(attempt).length) break;
      next = attempt;
    }
    gesture.current = next;
    setPreview(next);
  }
  const shown = preview ?? selected;
  const draftTitle = draft?.title.trim() || "New Reservation";
  const draftTime = selection
    ? calendarTimeRangeLabel(selection.start, selection.end)
        .replace(/:00/g, "")
        .replace(/\s+(AM|PM)/g, (_, period: string) => period.toLowerCase())
    : "";
  function showTooltip(day: number, slot: number) {
    if (
      !booking ||
      !ready ||
      !amenities.length ||
      drag.current ||
      selection ||
      !grid.current
    )
      return;
    const r = grid.current.getBoundingClientRect();
    setHover({
      day,
      slot,
      x: clamp(
        r.left +
          (r.width * (day + (day > 3 ? 1 : 0))) / 7 +
          (day > 3 ? -202 : 12),
        4,
        window.innerWidth - 194,
      ),
      y: clamp(
        r.top + clamp(slot * 27 - 20, 0, 330),
        4,
        window.innerHeight - 130,
      ),
    });
  }
  const rangeLabel =
    days[0].toLocaleString("en-US", { month: "short", day: "numeric" }) +
    " – " +
    (days[0].month === days[6].month
      ? days[6].day + ", " + days[6].year
      : days[6].toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }));
  return (
    <>
      <ControlRow>
        {controls}
        <Navigation aria-label="Calendar dates">
          <div style={{ position: "relative" }}>
            <DateRangeButton
              type="button"
              aria-expanded={datePicker}
              onClick={() => {
                setPicked(week);
                setDatePicker(!datePicker);
              }}
            >
              {rangeLabel}
              <CalendarIcon name="chevron" />
            </DateRangeButton>
            {datePicker && (
              <div
                className={css.week}
                onKeyDown={e => {
                  if (e.key === "Escape") setDatePicker(false);
                }}
              >
                <label>
                  Choose a week
                  <input
                    type="date"
                    value={picked}
                    onChange={e => setPicked(e.target.value)}
                  />
                </label>
                <button
                  disabled={!picked}
                  onClick={() => navigate(Temporal.PlainDate.from(picked))}
                >
                  View week
                </button>
              </div>
            )}
          </div>
          <TodayButton onClick={() => navigate(Temporal.Now.plainDateISO())}>
            Today
          </TodayButton>
          {([-1, 1] as const).map(n => (
            <ArrowButton
              key={n}
              aria-label={n < 0 ? "Previous week" : "Next week"}
              onClick={() => navigate(days[0].add({ days: n * 7 }))}
            >
              <CalendarIcon name={n < 0 ? "previous" : "next"} />
            </ArrowButton>
          ))}
        </Navigation>
      </ControlRow>
      {chips}
      {admin && booking && (
        <p>Booking for a chef · drag on available time slots</p>
      )}
      {failed && !admin && !!amenities.length && (
        <p role="alert">
          Availability could not be loaded.{" "}
          <button onClick={() => setRetry(n => n + 1)}>Retry</button>
        </p>
      )}
      <div className={css.wrapper}>
        <div className={css.headers}>
          {days.map(date => (
            <div
              key={date.toString()}
              className={
                date.equals(Temporal.Now.plainDateISO()) ? css.today : ""
              }
            >
              <small>
                {date.toLocaleString("en-US", { weekday: "short" })}
              </small>
              <b>{date.day}</b>
            </div>
          ))}
        </div>
        <div className={css.hours}>
          {Array.from({ length: 9 }, (_, i) => (
            <div key={i}>
              {(9 + i) % 12 || 12} {i < 3 ? "AM" : "PM"}
            </div>
          ))}
        </div>
        <div
          ref={grid}
          className={css.grid}
          onPointerMove={move}
          onPointerUp={() => {
            if (drag.current && !drag.current.move)
              commit(drag.current.current);
            drag.current = null;
            setPreview(null);
          }}
          onPointerCancel={() => {
            if (drag.current?.move) commit(drag.current.origin);
            drag.current = null;
            setPreview(null);
          }}
          onPointerLeave={() => setHover(null)}
        >
          {days.map((date, d) => {
            const morning = mornings[d];
            const items = visible
              .map(record => ({
                record,
                start: Math.max(
                  0,
                  (Date.parse(record.start_time) - morning) / halfHour,
                ),
                end: Math.min(
                  18,
                  (Date.parse(record.end_time) - morning) / halfHour,
                ),
              }))
              .filter(r => r.start < r.end);
            return (
              <div key={date.toString()} className={css.day}>
                {cells[d].map((available, s) => {
                  // slots that have started can't be booked, so they show
                  // as unavailable
                  const fraction =
                    amenities.length &&
                    !spanInPast({ day: d, start: s, end: s + 1 })
                      ? amenities.filter(a => available.includes(a)).length /
                        amenities.length
                      : 0;
                  const label = calendarTimeRangeLabel(
                    new Date(morning + s * halfHour).toISOString(),
                    new Date(morning + (s + 1) * halfHour).toISOString(),
                  );
                  const owners = new Map<string, number>();
                  if (admin && !booking)
                    for (const { record, start, end } of items) {
                      if (
                        record.approval_status === "approved" &&
                        start < s + 1 &&
                        end > s
                      ) {
                        const id = (
                          record as unknown as AdminCalendarReservation
                        ).chef.id;
                        owners.set(
                          id,
                          Math.max(owners.get(id) ?? 0, record.num_people),
                        );
                      }
                    }
                  return (
                    <button
                      key={s}
                      data-cell={d * 18 + s}
                      className={
                        css.cell +
                        " " +
                        (booking && amenities.length ? css.booking : "")
                      }
                      style={{
                        background:
                          !booking || !ready || !fraction
                            ? "white"
                            : fraction === 1
                              ? "#4b9f71"
                              : fraction <= 0.5
                                ? "#e0f2e7"
                                : "#a9d9bd",
                      }}
                      aria-label={
                        date.toString() +
                        ", " +
                        label +
                        (admin && !booking
                          ? ", " +
                            [...owners.values()].reduce((a, b) => a + b, 0) +
                            " chefs scheduled"
                          : "")
                      }
                      onPointerDown={e => {
                        if (e.button === 0) begin(d, s, e);
                      }}
                      onClick={e => {
                        if (e.detail === 0) begin(d, s);
                      }}
                      onPointerEnter={() => showTooltip(d, s)}
                      onPointerLeave={() => setHover(null)}
                      onFocus={() => showTooltip(d, s)}
                      onBlur={() => setHover(null)}
                      onKeyDown={e => {
                        const delta: Record<string, [number, number]> = {
                          ArrowLeft: [-1, 0],
                          ArrowRight: [1, 0],
                          ArrowUp: [0, -1],
                          ArrowDown: [0, 1],
                        };
                        const step = delta[e.key];
                        if (step) {
                          e.preventDefault();
                          grid.current
                            ?.querySelector<HTMLButtonElement>(
                              '[data-cell="' +
                                (clamp(d + step[0], 0, 6) * 18 +
                                  clamp(s + step[1], 0, 17)) +
                                '"]',
                            )
                            ?.focus();
                        }
                      }}
                    />
                  );
                })}
                {calendarLanes(items, width / 7, 6).map(block => {
                  const r = block.items[0],
                    status = r.approval_status;
                  const name = owner(r) ?? r.title,
                    time = calendarTimeRangeLabel(r.start_time, r.end_time),
                    conflict =
                      conflicts.has(r.id) || externalConflicts?.includes(r.id),
                    height = (block.end - block.start) * 27 - 4;
                  const summary = [
                    r.title,
                    owner(r),
                    date.toString(),
                    time,
                    status,
                    conflict ? "conflicting reservation" : "",
                  ]
                    .filter(Boolean)
                    .join(", ");
                  const count =
                    block.items.length +
                    " reservation" +
                    (block.items.length === 1 ? "" : "s");
                  return (
                    <button
                      key={r.id + "-" + block.start}
                      type="button"
                      disabled={disabled}
                      data-reservation-id={r.id}
                      data-short={height < 55}
                      className={`${css.event} ${css[status]}`}
                      style={{
                        top: block.start * 27 + 2,
                        height,
                        left:
                          "calc(" +
                          (block.lane / block.lanes) * 100 +
                          "% + " +
                          3 +
                          "px)",
                        width: "calc(" + 100 / block.lanes + "% - " + 6 + "px)",
                        outline:
                          selectedId === r.id ? "2px solid #20201e" : undefined,
                        outlineOffset: -2,
                      }}
                      title={summary}
                      aria-label={
                        block.compact
                          ? count +
                            ", " +
                            date.toString() +
                            ", " +
                            calendarTimeRangeLabel(
                              new Date(
                                morning + block.start * halfHour,
                              ).toISOString(),
                              new Date(
                                morning + block.end * halfHour,
                              ).toISOString(),
                            )
                          : summary
                      }
                      onClick={() => {
                        if (block.compact) {
                          setStack(block.items);
                          dialog.current?.showModal();
                        } else onViewReservation(r);
                      }}
                    >
                      <header>
                        <strong>
                          {block.compact ? count : admin ? name : r.title}
                        </strong>
                        {admin &&
                          !block.compact &&
                          status === "pending" &&
                          height < 68 && <em>Pending</em>}
                        {!block.compact && conflict && <b>!</b>}
                      </header>
                      {!block.compact && height >= 39 && (
                        <span>
                          {time
                            .replace(/:00/g, "")
                            .replace(/\s+([AP]M)/g, "$1")
                            .toLowerCase()}
                        </span>
                      )}
                      {!block.compact && height >= 55 && (
                        <span>
                          {r.num_people}{" "}
                          {r.num_people === 1 ? "guest" : "guests"}
                        </span>
                      )}
                      {!block.compact && height >= 68 && <em>{status}</em>}
                    </button>
                  );
                })}
                {shown?.day === d &&
                  (preview ? (
                    <div
                      aria-hidden="true"
                      className={css.preview}
                      style={{
                        top: shown.start * 27,
                        height: (shown.end - shown.start) * 27,
                      }}
                    />
                  ) : (
                    <button
                      className={css.draft}
                      data-short={shown.end - shown.start < 2}
                      title={draftTitle + ", " + draftTime}
                      style={{
                        top: shown.start * 27,
                        height: (shown.end - shown.start) * 27,
                      }}
                      aria-label="Move reservation with Up or Down"
                      onPointerDown={e => {
                        if (disabled || !selected) return;
                        drag.current = {
                          origin: selected,
                          current: selected,
                          move: true,
                          y: e.clientY,
                          required: chosen,
                        };
                        grid.current?.setPointerCapture(e.pointerId);
                      }}
                      onKeyDown={e => {
                        if (
                          !selected ||
                          disabled ||
                          !["ArrowUp", "ArrowDown"].includes(e.key)
                        )
                          return;
                        e.preventDefault();
                        const n = e.key === "ArrowUp" ? -1 : 1;
                        const next = {
                          ...selected,
                          start: selected.start + n,
                          end: selected.end + n,
                        };
                        if (
                          next.start >= 0 &&
                          next.end <= 18 &&
                          chosen.every(a => eligible(next).includes(a))
                        )
                          commit(next);
                        else
                          onUnavailable?.(
                            next.start >= 0 && spanInPast(next)
                              ? PAST_TIME_MESSAGE
                              : "Your selected amenities are unavailable for that time.",
                          );
                      }}
                    >
                      <strong>{draftTitle}</strong>
                      {shown.end - shown.start >= 2 && <span>{draftTime}</span>}
                    </button>
                  ))}
              </div>
            );
          })}
        </div>
      </div>
      {hover && !selection && (
        <div
          role="tooltip"
          className={css.tooltip}
          style={{ top: hover.y, left: hover.x }}
        >
          {[false, true].map(open => {
            const list = AMENITIES.filter(
              a => cells[hover.day][hover.slot].includes(a.value) === open,
            );
            return (
              list.length > 0 && (
                <div key={String(open)} className={open ? "" : css.unavailable}>
                  <strong>{open ? "Available" : "Unavailable"}</strong>
                  {list.map(a => (
                    <div key={a.value}>
                      <CalendarIcon
                        name={a.value === "oven" ? "oven" : "prepTable"}
                      />
                      {a.label}
                    </div>
                  ))}
                </div>
              )
            );
          })}
        </div>
      )}
      <dialog
        ref={dialog}
        className={css.dialog}
        aria-label="Reservations at this time"
      >
        <button onClick={() => dialog.current?.close()}>Close</button>
        {stack.map(r => (
          <button
            key={r.id}
            onClick={() => {
              dialog.current?.close();
              onViewReservation(r);
            }}
          >
            {r.title} · {owner(r)} ·{" "}
            {calendarTimeRangeLabel(r.start_time, r.end_time)} ·{" "}
            {r.approval_status}
            {conflicts.has(r.id) && " · conflicting reservation"}
          </button>
        ))}
      </dialog>
    </>
  );
}

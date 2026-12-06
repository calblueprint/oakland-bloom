"use client";

import type { AdminCalendarReservation } from "@/types/reservations";
import { useEffect, useRef, useState, useTransition } from "react";
import { manageAdminReservation } from "@/actions/reservations/manageAdminReservation";
import { amenityLabel } from "@/lib/bookingRequest";
import {
  calendarDateRangeLabel,
  calendarTimeRangeLabel,
} from "@/lib/calendarTime";
import { competingGroup } from "@/lib/competingReservations";
import css from "./requests.module.css";

export function ConflictReview({
  booking,
  conflicts,
  onClose,
  onSuccess,
}: {
  booking: AdminCalendarReservation;
  conflicts: Map<string, AdminCalendarReservation[]>;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [keep, setKeep] = useState<AdminCalendarReservation>(),
    [error, setError] = useState(""),
    [busy, submit] = useTransition();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  const group = competingGroup(booking, conflicts);
  const decline = keep
    ? (conflicts.get(keep.id)?.filter(r => r.approval_status === "pending") ??
      [])
    : [];
  return (
    <dialog
      className={css.dialog}
      ref={ref}
      aria-labelledby="review-title"
      onCancel={e => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <header>
        <h2 id="review-title">Review conflicting reservations</h2>
        <button
          aria-label="Close conflict review"
          onClick={onClose}
          disabled={busy}
        >
          ×
        </button>
      </header>
      <p>
        These reservations need the same amenities at overlapping times. Choose
        which booking to keep.
      </p>
      {group.map(r => (
        <section key={r.id}>
          <header>
            <strong>{r.title}</strong>
            <span className={css.badge}>{r.approval_status}</span>
          </header>
          <p>
            {r.chef.name} · {calendarDateRangeLabel(r.start_time, r.end_time)}
          </p>
          <p>
            {calendarTimeRangeLabel(r.start_time, r.end_time)} ·{" "}
            {r.amenities.map(amenityLabel).join(", ")}
          </p>
          <button
            disabled={
              busy ||
              conflicts
                .get(r.id)
                ?.some(other => other.approval_status === "approved")
            }
            onClick={() => setKeep(r)}
          >
            Keep{" "}
            {r.approval_status === "pending"
              ? "this request"
              : "approved booking"}
          </button>
        </section>
      ))}
      {keep && (
        <section aria-live="polite">
          <p>
            Keep {keep.title}.{" "}
            {decline.length
              ? "Decline " +
                decline
                  .map(r => r.title + " (" + r.chef.name + ")")
                  .join(", ") +
                "."
              : "No competing pending requests."}
          </p>
          <button
            disabled={busy}
            onClick={() =>
              submit(async () => {
                const result = await manageAdminReservation(keep, {
                  type: "resolve",
                  decline: decline.map(r => r.id),
                });
                if (result.error) setError(result.error);
                else onSuccess();
              })
            }
          >
            Confirm resolution
          </button>
        </section>
      )}
      {error && <p role="alert">{error}</p>}
    </dialog>
  );
}

"use client";

import { useEffect, useRef } from "react";
import css from "./CalendarView/week.module.css";

export function CancelReservationDialog({
  onClose,
  onConfirm,
  busy,
}: {
  onClose: () => void;
  onConfirm: () => void;
  busy: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      className={css.dialog}
      ref={ref}
      aria-labelledby="cancel-heading"
      onCancel={e => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={e => {
        if (!busy && e.target === e.currentTarget) onClose();
      }}
    >
      <section>
        <h2 id="cancel-heading">Cancel reservation?</h2>
        <button autoFocus disabled={busy} onClick={onClose}>
          Keep Reservation
        </button>
        <button disabled={busy} onClick={onConfirm}>
          Cancel Reservation
        </button>
      </section>
    </dialog>
  );
}

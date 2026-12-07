"use client";

import { useEffect, useRef } from "react";
import css from "../CalendarView/week.module.css";
import {
  ConfirmCancelButton,
  DialogActions,
  DialogBody,
  KeepButton,
} from "./styles";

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
      <DialogBody>
        <h2 id="cancel-heading">Cancel reservation?</h2>
        <p>This can&apos;t be undone.</p>
        <DialogActions>
          <KeepButton type="button" autoFocus disabled={busy} onClick={onClose}>
            Keep Reservation
          </KeepButton>
          <ConfirmCancelButton
            type="button"
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? "Cancelling…" : "Cancel Reservation"}
          </ConfirmCancelButton>
        </DialogActions>
      </DialogBody>
    </dialog>
  );
}

"use client";

import {
  startTransition,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { removeAdministrator } from "@/actions/admin/manage-administrators";
import {
  ConfirmCancelButton,
  DialogActions,
  DialogBody,
  KeepButton,
} from "@/components/calendar/CancelReservationDialog/styles";
import { Dialog, DialogError } from "./styles";

// no Figma frame for this step, so it matches the cancel reservation dialog
export default function RemoveAdministratorDialog({
  userId,
  name,
  onClose,
  onRemoved,
}: {
  userId: string;
  name: string;
  onClose: () => void;
  onRemoved: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const keepButton = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [removing, startRemoving] = useTransition();

  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);

  // on open, and again after a failure: disabling the buttons dropped focus
  useEffect(() => {
    if (!removing) keepButton.current?.focus();
  }, [removing]);

  function remove() {
    setError(null);
    startRemoving(async () => {
      const result = await removeAdministrator(userId).catch(() => ({
        error: "We couldn't confirm the change. Please try again.",
      }));
      // see InviteRow: lands together with the refreshed list
      startTransition(() => {
        if (result.error) setError(result.error);
        else onRemoved();
      });
    });
  }

  return (
    <Dialog
      ref={dialog}
      aria-labelledby="remove-heading"
      aria-describedby="remove-details"
      onCancel={e => {
        e.preventDefault();
        if (!removing) onClose();
      }}
      // browsers let a second Escape close it regardless. ignore the late
      // event from strict mode's extra close, when it's already open again
      onClose={e => {
        if (e.currentTarget.open) return;
        // still removing: stay open so a failure can be shown
        if (removing) e.currentTarget.showModal();
        else onClose();
      }}
      onClick={e => {
        if (!removing && e.target === e.currentTarget) onClose();
      }}
    >
      <DialogBody>
        <h2 id="remove-heading">Remove {name} as an administrator?</h2>
        <p id="remove-details">
          They&apos;ll lose admin access. Their account won&apos;t be deleted.
        </p>
        {error && <DialogError role="alert">{error}</DialogError>}
        <DialogActions>
          <KeepButton
            ref={keepButton}
            type="button"
            disabled={removing}
            onClick={onClose}
          >
            Keep Admin
          </KeepButton>
          <ConfirmCancelButton
            type="button"
            disabled={removing}
            onClick={remove}
          >
            {removing ? "Removing…" : "Remove Admin"}
          </ConfirmCancelButton>
        </DialogActions>
      </DialogBody>
    </Dialog>
  );
}

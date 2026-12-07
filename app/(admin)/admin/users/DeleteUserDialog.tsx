"use client";

import type { ActiveUser } from "@/types/users";
import { useRef } from "react";
import Image from "next/image";
import trash from "@/assets/images/accounts/trash.svg";
import {
  CancelDialogButton,
  ConfirmDeleteButton,
  DeleteButton,
  DeleteDialog,
  DialogActions,
  DialogDescription,
  DialogTitle,
} from "./styles";

export default function DeleteUserDialog({ user }: { user: ActiveUser }) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const openDialog = () => {
    dialogRef.current?.showModal();
  };

  const closeDialog = () => {
    dialogRef.current?.close();
  };

  return (
    <>
      <DeleteButton
        type="button"
        aria-label={`Delete account for ${user.name || user.email}`}
        onClick={openDialog}
      >
        <Image src={trash} alt="" width={24} height={24} />
      </DeleteButton>

      <DeleteDialog ref={dialogRef} aria-label="Delete Account">
        <DialogTitle>Delete Account</DialogTitle>

        <DialogDescription>
          Are you sure you want to delete{" "}
          <strong>{user.name || user.email}</strong>&apos;s account?
        </DialogDescription>

        <DialogDescription>
          Account deletion is not yet available
        </DialogDescription>

        <DialogActions>
          <CancelDialogButton type="button" onClick={closeDialog} autoFocus>
            Cancel
          </CancelDialogButton>

          <ConfirmDeleteButton type="button" disabled>
            Delete Account
          </ConfirmDeleteButton>
        </DialogActions>
      </DeleteDialog>
    </>
  );
}

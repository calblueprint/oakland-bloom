"use client";

import type { Administrator } from "@/actions/supabase/queries/administrators";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import plusIcon from "@/assets/images/accounts/plus.svg";
import trashIcon from "@/assets/images/accounts/trash.svg";
import InviteRow from "./InviteRow";
import RemoveAdministratorDialog from "./RemoveAdministratorDialog";
import {
  Card,
  CardInfo,
  CardName,
  CardRole,
  EmptyState,
  Header,
  HeaderRow,
  IconButton,
  IconSpace,
  InviteButton,
  List,
  PendingEmail,
  PendingText,
  Subtitle,
  Title,
  VisuallyHidden,
} from "./styles";

// the header is in here too because its button opens the list's invite row
export default function AdministratorList({
  administrators,
  currentUserId,
}: {
  administrators: Administrator[];
  currentUserId: string;
}) {
  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState<Administrator | null>(null);
  const [notice, setNotice] = useState("");
  const inviteButton = useRef<HTMLButtonElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const removeButton = useRef<HTMLButtonElement>(null);
  const focusNext = useRef<HTMLButtonElement>(null);

  // closing the row or dialog removes the focused control, so send focus
  // somewhere useful once it's gone
  useEffect(() => {
    focusNext.current?.focus();
    focusNext.current = null;
  }, [inviting, removing]);

  function openInvite() {
    // cleared so inviting the same address again is announced again
    setNotice("");
    setInviting(true);
    // already open: the row only focuses itself when it first appears
    emailInput.current?.focus();
  }

  function closeInvite() {
    focusNext.current = inviteButton.current;
    setInviting(false);
  }

  function openRemove(administrator: Administrator, button: HTMLButtonElement) {
    setNotice("");
    removeButton.current = button;
    setRemoving(administrator);
  }

  function closeRemove() {
    focusNext.current = removeButton.current;
    setRemoving(null);
  }

  return (
    <>
      <Header>
        <Title>Administrator Accounts</Title>
        <HeaderRow>
          <Subtitle>Review active staff</Subtitle>
          <InviteButton ref={inviteButton} type="button" onClick={openInvite}>
            Invite Admin
            <Image src={plusIcon} alt="" />
          </InviteButton>
        </HeaderRow>
      </Header>

      {/* the list changing is the visible confirmation; this says it aloud */}
      <VisuallyHidden role="status">{notice}</VisuallyHidden>

      {administrators.length === 0 && !inviting ? (
        <EmptyState>There are no administrators yet.</EmptyState>
      ) : (
        <List>
          {inviting && (
            <InviteRow
              inputRef={emailInput}
              onDiscard={closeInvite}
              onSent={email => {
                setNotice(`Invite sent to ${email}.`);
                closeInvite();
              }}
            />
          )}
          {administrators.map(administrator =>
            administrator.status === "pending" ? (
              <Card key={administrator.userId}>
                <PendingText>
                  Pending invite sent to{" "}
                  <PendingEmail>{administrator.email}</PendingEmail>
                </PendingText>
              </Card>
            ) : (
              <Card key={administrator.userId}>
                <CardInfo>
                  <CardName>
                    {administrator.name || administrator.email}
                  </CardName>
                  <CardRole>Administrator</CardRole>
                </CardInfo>
                {administrator.userId === currentUserId ? (
                  // admins can't remove themselves
                  <IconSpace />
                ) : (
                  <IconButton
                    type="button"
                    aria-label={`Remove ${administrator.name || administrator.email}`}
                    onClick={e => openRemove(administrator, e.currentTarget)}
                  >
                    <Image src={trashIcon} alt="" />
                  </IconButton>
                )}
              </Card>
            ),
          )}
        </List>
      )}

      {removing && (
        <RemoveAdministratorDialog
          userId={removing.userId}
          name={removing.name || removing.email}
          onClose={closeRemove}
          onRemoved={() => {
            setNotice(
              `${removing.name || removing.email} is no longer an administrator.`,
            );
            // their trash button is gone with their card
            focusNext.current = inviteButton.current;
            setRemoving(null);
          }}
        />
      )}
    </>
  );
}

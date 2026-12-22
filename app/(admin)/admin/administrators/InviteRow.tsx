"use client";

import type { FormEvent, RefObject } from "react";
import {
  startTransition,
  useEffect,
  useId,
  useState,
  useTransition,
} from "react";
import Image from "next/image";
import { inviteAdministrator } from "@/actions/admin/manage-administrators";
import trashIcon from "@/assets/images/accounts/trash.svg";
import {
  Card,
  EmailField,
  EmailInput,
  ErrorText,
  IconButton,
  InviteActions,
  InviteForm,
  SendButton,
} from "./styles";

// Figma: 1373-7450. the draft card that opens at the top of the list
export default function InviteRow({
  inputRef,
  onDiscard,
  onSent,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  onDiscard: () => void;
  onSent: (email: string) => void;
}) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, startSending] = useTransition();
  const errorId = useId();

  // on open, and again after a failed send: disabling the input dropped focus
  useEffect(() => {
    if (!sending) inputRef.current?.focus();
  }, [sending, inputRef]);

  function send(event: FormEvent) {
    event.preventDefault();
    if (sending) return;

    const address = email.trim();
    // checked here rather than by the browser so every error looks the same
    if (!address || inputRef.current?.validity.typeMismatch) {
      setError("Enter a valid email address.");
      inputRef.current?.focus();
      return;
    }

    setError(null);
    startSending(async () => {
      const result = await inviteAdministrator(address).catch(() => ({
        error: "We couldn't confirm the invite was sent. Please try again.",
      }));
      // state set after an await needs its own transition to land together
      // with the refreshed list
      startTransition(() => {
        if (result.error) setError(result.error);
        else onSent(address);
      });
    });
  }

  return (
    <Card
      onKeyDown={e => {
        if (e.key === "Escape" && !sending) onDiscard();
      }}
    >
      <InviteForm noValidate onSubmit={send}>
        <EmailField>
          <EmailInput
            ref={inputRef}
            type="email"
            aria-label="Email address"
            aria-invalid={error !== null}
            aria-describedby={error ? errorId : undefined}
            placeholder="Enter Email Address"
            // the browser would suggest the admin's own address
            autoComplete="off"
            value={email}
            disabled={sending}
            onChange={e => {
              setEmail(e.target.value);
              setError(null);
            }}
          />
          {error && (
            <ErrorText id={errorId} role="alert">
              {error}
            </ErrorText>
          )}
        </EmailField>
        <InviteActions>
          <SendButton type="submit" disabled={sending}>
            {sending ? "Sending…" : "Send"}
          </SendButton>
          <IconButton
            type="button"
            aria-label="Discard invite"
            disabled={sending}
            onClick={onDiscard}
          >
            <Image src={trashIcon} alt="" />
          </IconButton>
        </InviteActions>
      </InviteForm>
    </Card>
  );
}

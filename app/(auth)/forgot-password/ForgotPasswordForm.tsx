"use client";

import { ComponentProps, useState } from "react";
import Image from "next/image";
import {
  requestPasswordReset,
  RequestPasswordResetErrorCode,
} from "@/actions/auth/request-password-reset";
import dot from "@/assets/images/dot.svg";
import AuthShell from "../AuthShell";
import { TextField } from "../fields";
import {
  ErrorText,
  Form,
  LinkButton,
  Message,
  MessageEmail,
  SubmitButton,
  TextLink,
} from "../styles";

// no Figma frame for this screen, so it follows the sign-in screens

const errorMessages: Record<RequestPasswordResetErrorCode, string> = {
  invalid_email: "Enter a valid email address.",
  rate_limited: "Too many attempts. Try again in a few minutes.",
  unknown: "Something went wrong. Please try again.",
};

export default function ForgotPasswordForm({
  initialEmail,
}: {
  initialEmail: string;
}) {
  const [email, setEmail] = useState(initialEmail);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit: ComponentProps<"form">["onSubmit"] = async e => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const result = await requestPasswordReset(email);
      if (result.error) setError(errorMessages[result.error]);
      else setSent(true);
    } catch {
      setError(
        "Could not reach the server. Check your connection and try again.",
      );
    }
    setIsLoading(false);
  };

  if (sent) {
    return (
      <AuthShell
        heading="Check Your Email"
        footer={
          <>
            <TextLink href="/login">Back to sign in</TextLink>
            <Image src={dot} alt="" />
            <LinkButton type="button" onClick={() => setSent(false)}>
              Try again
            </LinkButton>
          </>
        }
      >
        <Message role="status">
          {/* same words whether or not the account exists */}
          <p>
            If <MessageEmail>{email}</MessageEmail> has an account, we sent it a
            link to reset the password.
          </p>
          <p>The link works once and expires soon.</p>
        </Message>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      heading="Reset Your Password"
      footer={<TextLink href="/login">Back to sign in</TextLink>}
    >
      <Form onSubmit={handleSubmit}>
        <TextField
          id="email"
          label="Email"
          type="email"
          autoComplete="username"
          placeholder="Email Address"
          value={email}
          onChange={e => setEmail(e.target.value)}
          disabled={isLoading}
          aria-invalid={error === errorMessages.invalid_email}
          autoFocus
          required
        />

        {error && <ErrorText role="alert">{error}</ErrorText>}

        <SubmitButton type="submit" disabled={isLoading}>
          Send reset link
        </SubmitButton>
      </Form>
    </AuthShell>
  );
}

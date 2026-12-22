"use client";

import { ComponentProps, useEffect, useRef, useState } from "react";
import { unstable_rethrow, useRouter } from "next/navigation";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import {
  acceptInvite,
  AcceptInviteErrorCode,
} from "@/actions/auth/accept-invite";
import { signOut } from "@/actions/auth/logout";
import AuthShell from "@/app/(auth)/AuthShell";
import { PasswordField, TextField } from "@/app/(auth)/fields";
import {
  CheckIcon,
  CheckItem,
  CheckLine,
  Checklist,
  ErrorText,
  Form,
  LinkButton,
  Message,
  SrOnly,
  SubmitButton,
  TextLink,
} from "@/app/(auth)/styles";
import {
  MAX_TEXT_LENGTH,
  meetsPasswordRules,
  OnboardingFieldErrors,
  passwordRules,
} from "@/lib/auth/validation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { InviteTokens, parseInviteHash } from "./inviteLink";

// no Figma frame for this screen, so it follows the sign-up account screen

const errorMessages: Record<AcceptInviteErrorCode, string> = {
  signed_out: "Your session ended. Ask an administrator for a new invite.",
  invalid_input: "Please fill in every field.",
  weak_password: "That password is too weak. Try a different one.",
  unknown: "Couldn't finish your account. Please try again.",
};

const PASSWORD_RULES_ERROR = "Password doesn't meet the requirements yet.";

type View = "loading" | "form" | "invalid" | "offline";

export default function AcceptInviteForm({
  email,
  homePath,
}: {
  // set when the signed-in user still has an invite to finish
  email: string | null;
  // set when the signed-in user has nothing to do here
  homePath: string | null;
}) {
  const router = useRouter();
  const [view, setView] = useState<View>("loading");
  // kept in memory so a dropped connection doesn't waste a one-time link
  const tokens = useRef<InviteTokens | null>(null);
  const started = useRef(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<OnboardingFieldErrors>({});
  const [isLoading, setIsLoading] = useState(false);

  const openInvite = async () => {
    if (tokens.current) {
      try {
        const { error: sessionError } =
          await getSupabaseBrowserClient().auth.setSession(tokens.current);
        if (!sessionError) {
          // full reload so the server renders this page for the new session
          window.location.replace(window.location.pathname);
          return;
        }
        if (isAuthRetryableFetchError(sessionError)) {
          setView("offline");
          return;
        }
      } catch {
        // malformed tokens: same as a bad link
      }
    }

    // no usable link, so go by whoever is already signed in. this is also how
    // a reload picks up where they left off
    if (homePath) router.replace(homePath);
    else setView(email ? "form" : "invalid");
  };

  useEffect(() => {
    // strict mode runs effects twice, and the hash is gone the second time
    if (started.current) return;
    started.current = true;

    tokens.current = parseInviteHash(window.location.hash);
    // clear the tokens before creating the Supabase client: it's PKCE-only, so
    // it would read this hash on startup, reject it and leave it in the URL
    if (window.location.hash) {
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname + window.location.search,
      );
    }
    void openInvite();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the link is only read once
  }, []);

  const allRulesMet = meetsPasswordRules(password);
  const showChecklist =
    (passwordFocused || password.length > 0) && !allRulesMet;

  const handleSubmit: ComponentProps<"form">["onSubmit"] = async e => {
    e.preventDefault();
    setError(null);
    if (!allRulesMet) {
      setError(PASSWORD_RULES_ERROR);
      return;
    }
    setIsLoading(true);

    try {
      // redirects by itself on success, so only failures come back
      const result = await acceptInvite({ firstName, lastName, password });
      if (result?.error) {
        const serverFieldErrors = result.fieldErrors ?? {};
        setFieldErrors(serverFieldErrors);
        // field errors show under their boxes instead of a generic message
        setError(
          Object.keys(serverFieldErrors).length > 0
            ? null
            : errorMessages[result.error],
        );
        setIsLoading(false);
      }
    } catch (err) {
      // let Next's redirect through instead of treating it as an error
      unstable_rethrow(err);
      setError(
        "Could not reach the server. Check your connection and try again.",
      );
      setIsLoading(false);
    }
  };

  if (view === "loading") {
    return (
      <AuthShell heading="Accept Your Invite">
        <Message role="status">
          <p>Checking your invite…</p>
        </Message>
      </AuthShell>
    );
  }

  if (view === "offline") {
    return (
      <AuthShell
        heading="Accept Your Invite"
        footer={
          <LinkButton
            type="button"
            onClick={() => {
              setView("loading");
              void openInvite();
            }}
          >
            Try again
          </LinkButton>
        }
      >
        <Message role="alert">
          <p>
            Could not reach the server. Check your connection and try again.
          </p>
        </Message>
      </AuthShell>
    );
  }

  if (view === "invalid") {
    return (
      <AuthShell
        heading="Invite Link Not Valid"
        footer={<TextLink href="/login">Back to sign in</TextLink>}
      >
        <Message role="alert">
          <p>This invite link is missing, expired or already used.</p>
          <p>Ask an administrator to send you a new invite.</p>
        </Message>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      heading="Finish Your Account"
      footer={
        <form
          action={async () => {
            await signOut();
          }}
        >
          <LinkButton type="submit">Sign out</LinkButton>
        </form>
      }
    >
      <Form onSubmit={handleSubmit}>
        {/* "username" ties the new password to this email in password managers */}
        <TextField
          id="email"
          label="Email"
          type="email"
          autoComplete="username"
          value={email ?? ""}
          readOnly
        />

        <TextField
          id="firstName"
          label="First name"
          type="text"
          autoComplete="given-name"
          placeholder="First name"
          value={firstName}
          onChange={e => {
            setFirstName(e.target.value);
            setFieldErrors(errors => ({ ...errors, firstName: undefined }));
          }}
          disabled={isLoading}
          maxLength={MAX_TEXT_LENGTH}
          error={fieldErrors.firstName}
          autoFocus
          required
        />

        <TextField
          id="lastName"
          label="Last name"
          type="text"
          autoComplete="family-name"
          placeholder="Last name"
          value={lastName}
          onChange={e => {
            setLastName(e.target.value);
            setFieldErrors(errors => ({ ...errors, lastName: undefined }));
          }}
          disabled={isLoading}
          maxLength={MAX_TEXT_LENGTH}
          error={fieldErrors.lastName}
          required
        />

        <PasswordField
          id="password"
          label="Create password"
          autoComplete="new-password"
          placeholder="Create password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          onFocus={() => setPasswordFocused(true)}
          onBlur={() => setPasswordFocused(false)}
          disabled={isLoading}
          aria-describedby="password-rules"
          aria-invalid={
            error === PASSWORD_RULES_ERROR ||
            error === errorMessages.weak_password
          }
          required
        />

        {/* always mounted so screen readers hear rules flip as they type */}
        <div id="password-rules" aria-live="polite">
          {showChecklist && (
            <Checklist>
              {passwordRules.map(rule => {
                const met = rule.test(password);
                return (
                  <CheckItem key={rule.label}>
                    <CheckIcon aria-hidden="true">{met ? "✓" : "○"}</CheckIcon>
                    {rule.label}
                    <SrOnly>{met ? "(met)" : "(not met)"}</SrOnly>
                  </CheckItem>
                );
              })}
            </Checklist>
          )}

          {allRulesMet && (
            <CheckLine>
              <CheckIcon aria-hidden="true">✓</CheckIcon>
              Password requirements met
            </CheckLine>
          )}
        </div>

        {error && <ErrorText role="alert">{error}</ErrorText>}

        <SubmitButton type="submit" disabled={isLoading}>
          Continue
        </SubmitButton>
      </Form>
    </AuthShell>
  );
}

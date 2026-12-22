"use client";

import { ComponentProps, useEffect, useRef, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { signOut } from "@/actions/auth/logout";
import {
  resetPassword,
  ResetPasswordErrorCode,
} from "@/actions/auth/reset-password";
import {
  InviteTokens,
  parseInviteHash,
} from "@/app/(account)/accept-invite/inviteLink";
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
import { meetsPasswordRules, passwordRules } from "@/lib/auth/validation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

// no Figma frame for this screen, so it follows the accept-invite screen

const errorMessages: Record<ResetPasswordErrorCode, string> = {
  invalid_link: "This link has expired. Request a new one to continue.",
  weak_password: "That password is too weak. Try a different one.",
  same_password: "That's already your password. Choose a different one.",
  unknown: "Couldn't reset your password. Please try again.",
};

const PASSWORD_RULES_ERROR = "Password doesn't meet the requirements yet.";

type View = "loading" | "form" | "invalid" | "offline";

export default function ResetPasswordForm({
  email,
  isSignedIn,
}: {
  // set when the session came from a recent emailed link
  email: string | null;
  isSignedIn: boolean;
}) {
  const [view, setView] = useState<View>("loading");
  // kept in memory so a dropped connection doesn't waste a one-time link
  const tokens = useRef<InviteTokens | null>(null);
  const started = useRef(false);

  const [password, setPassword] = useState("");
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const openLink = async () => {
    if (tokens.current) {
      try {
        const { error: sessionError } =
          await getSupabaseBrowserClient().auth.setSession(tokens.current);
        if (!sessionError) {
          // full reload so the server checks the new session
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

    // no usable link, so go by the current session. this is also how a reload
    // picks up where they left off
    setView(email ? "form" : "invalid");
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
    void openLink();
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
      const result = await resetPassword(password);
      if (result?.error) {
        setError(errorMessages[result.error]);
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

  const signOutForm = (
    <form
      action={async () => {
        await signOut();
      }}
    >
      <LinkButton type="submit">Sign out</LinkButton>
    </form>
  );

  if (view === "loading") {
    return (
      <AuthShell heading="Reset Your Password">
        <Message role="status">
          <p>Checking your link…</p>
        </Message>
      </AuthShell>
    );
  }

  if (view === "offline") {
    return (
      <AuthShell
        heading="Reset Your Password"
        footer={
          <LinkButton
            type="button"
            onClick={() => {
              setView("loading");
              void openLink();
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
        heading="Reset Link Not Valid"
        footer={
          // /forgot-password sends signed-in users home
          isSignedIn ? (
            signOutForm
          ) : (
            <TextLink href="/forgot-password">Request a new link</TextLink>
          )
        }
      >
        <Message role="alert">
          <p>This reset link is missing, expired or already used.</p>
          {isSignedIn && <p>Sign out to request a new one.</p>}
        </Message>
      </AuthShell>
    );
  }

  return (
    <AuthShell heading="Choose a New Password" footer={signOutForm}>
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

        <PasswordField
          id="password"
          label="New password"
          autoComplete="new-password"
          placeholder="New password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          onFocus={() => setPasswordFocused(true)}
          onBlur={() => setPasswordFocused(false)}
          disabled={isLoading}
          aria-describedby="password-rules"
          aria-invalid={
            error === PASSWORD_RULES_ERROR ||
            error === errorMessages.weak_password ||
            error === errorMessages.same_password
          }
          autoFocus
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
          Save password
        </SubmitButton>
      </Form>
    </AuthShell>
  );
}

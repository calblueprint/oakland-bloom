"use server";

import { headers } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { isValidEmail, normalizeEmail } from "@/lib/auth/validation";
import { getSupabaseEnv } from "@/lib/supabase/env";
import Logger from "../logging";

export type RequestPasswordResetErrorCode =
  "invalid_email" | "rate_limited" | "unknown";

// emails a password reset link. success never says whether the address has an
// account, so the form has to show the same message either way
export async function requestPasswordReset(
  rawEmail: string,
): Promise<{ error?: RequestPasswordResetErrorCode }> {
  // server action args come straight off the network, so don't trust their types
  const email = normalizeEmail(typeof rawEmail === "string" ? rawEmail : "");
  if (!isValidEmail(email)) return { error: "invalid_email" };

  // not the cookie client: its PKCE links only open in the browser that asked,
  // and people often open the email on another device
  const { url, key } = getSupabaseEnv();
  const supabase = createClient(url, key, {
    auth: {
      flowType: "implicit",
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  const origin = (await headers()).get("origin");
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: origin ? `${origin}/reset-password` : undefined,
  });

  if (error) {
    // code only: the message can contain the address
    Logger.error(`Error requesting password reset: ${error.code}`);
    return {
      error:
        error.code === "over_email_send_rate_limit" ||
        error.code === "over_request_rate_limit"
          ? "rate_limited"
          : "unknown",
    };
  }

  return {};
}

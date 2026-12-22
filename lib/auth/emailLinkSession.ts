import "server-only";
import { getSupabaseServerClient } from "@/lib/supabase/server";

// Supabase records this project's emailed links as "otp"
const EMAIL_LINK_METHODS = ["otp", "recovery"];
const MAX_AGE_SECONDS = 60 * 60;

// true only when the session was opened from an emailed link in the last hour.
// without this, anyone at a signed-in browser could change the password
export async function hasRecentEmailLinkSession(): Promise<boolean> {
  const supabase = await getSupabaseServerClient();
  // getClaims verifies the token, unlike getSession
  const { data, error } = await supabase.auth.getClaims();
  const amr: unknown = data?.claims?.amr;
  // fail closed: no verified claims means no reset
  if (error || !Array.isArray(amr)) return false;

  const oldest = Date.now() / 1000 - MAX_AGE_SECONDS;
  return amr.some(
    entry =>
      EMAIL_LINK_METHODS.includes(entry?.method) &&
      typeof entry.timestamp === "number" &&
      entry.timestamp >= oldest,
  );
}

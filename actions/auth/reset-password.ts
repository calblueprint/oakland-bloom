"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAccount } from "@/actions/supabase/queries/account";
import { hasRecentEmailLinkSession } from "@/lib/auth/emailLinkSession";
import { meetsPasswordRules } from "@/lib/auth/validation";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import Logger from "../logging";

export type ResetPasswordErrorCode =
  "invalid_link" | "weak_password" | "same_password" | "unknown";

// sets a new password for someone who came from a reset link. redirects on
// success, so only failures come back
export async function resetPassword(
  rawPassword: string,
): Promise<{ error: ResetPasswordErrorCode }> {
  // the page checks this too, but this endpoint is callable directly
  const account = await getAccount();
  if (!account || !(await hasRecentEmailLinkSession())) {
    return { error: "invalid_link" };
  }

  // server action args come straight off the network, so don't trust their types
  const password = typeof rawPassword === "string" ? rawPassword : "";
  if (!meetsPasswordRules(password)) return { error: "weak_password" };

  const supabase = await getSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    Logger.error(`Error resetting password: ${error.code}`);
    if (error.code === "weak_password") return { error: "weak_password" };
    if (error.code === "same_password") return { error: "same_password" };
    return { error: "unknown" };
  }

  // whoever knew the old password shouldn't stay signed in. the password has
  // already changed, so a failure here isn't a failed reset
  const { error: signOutError } = await supabase.auth.signOut({
    scope: "others",
  });
  if (signOutError) {
    Logger.error(`Error signing out other sessions: ${signOutError.code}`);
  }

  revalidatePath("/", "layout");
  redirect(account.homePath);
}

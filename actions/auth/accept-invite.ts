"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAccount } from "@/actions/supabase/queries/account";
import {
  cleanOnboardingInput,
  meetsPasswordRules,
  OnboardingFieldErrors,
  validateOnboarding,
} from "@/lib/auth/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import Logger from "../logging";

export type AcceptInviteInput = {
  firstName: string;
  lastName: string;
  password: string;
};

export type AcceptInviteErrorCode =
  "signed_out" | "invalid_input" | "weak_password" | "unknown";

export type AcceptInviteResult = {
  error: AcceptInviteErrorCode;
  fieldErrors?: OnboardingFieldErrors;
};

// finishes an invited administrator's account. redirects on success, so only
// failures come back
export async function acceptInvite(
  input: AcceptInviteInput,
): Promise<AcceptInviteResult> {
  const account = await getAccount();
  // they have no password yet, so /login would be a dead end
  if (!account) return { error: "signed_out" };
  // a saved name means setup is done. without this check, any admin session
  // could reset its password here
  if (!account.isAdmin || account.saved.firstName || account.saved.lastName) {
    redirect(account.homePath);
  }

  // server action args come straight off the network, so don't trust their types
  const profile = cleanOnboardingInput(input);
  const password = typeof input?.password === "string" ? input.password : "";
  const fieldErrors = validateOnboarding(profile, ["firstName", "lastName"]);
  if (Object.keys(fieldErrors).length > 0) {
    return { error: "invalid_input", fieldErrors };
  }
  if (!meetsPasswordRules(password)) return { error: "weak_password" };

  // password first: the name marks setup as done, so it has to be saved last
  const supabase = await getSupabaseServerClient();
  const { error: passwordError } = await supabase.auth.updateUser({ password });
  // same_password means an earlier try set it and then failed to save the name
  if (passwordError && passwordError.code !== "same_password") {
    Logger.error(
      `Error setting invite password: ${passwordError.message} (${passwordError.code})`,
    );
    return {
      error:
        passwordError.code === "weak_password" ? "weak_password" : "unknown",
    };
  }

  // users can't write this table, so save with the service role. the row is
  // always the signed-in user's own, and only the name is written
  const { data: saved, error: nameError } = await getSupabaseAdminClient()
    .from("users")
    .update({ name: `${profile.firstName} ${profile.lastName}` })
    .eq("userid", account.userId)
    .select("userid")
    .maybeSingle();
  if (nameError || !saved) {
    Logger.error(
      `Error saving invited admin name: ${nameError?.message ?? "no row updated"}`,
    );
    return { error: "unknown" };
  }

  revalidatePath("/", "layout");
  redirect(account.homePath);
}

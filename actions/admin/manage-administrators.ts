"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getAccount } from "@/actions/supabase/queries/account";
import { parseAccountId } from "@/lib/admin/accountsView";
import { isValidEmail, normalizeEmail } from "@/lib/auth/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import Logger from "../logging";

// error is copy to show the admin, null when it worked
export type AdministratorActionResult = { error: string | null };

const INVITE_FAILED = "Couldn't send the invite. Please try again.";
const REMOVE_FAILED = "Couldn't remove this administrator. Please try again.";
const NOT_FOUND =
  "That administrator couldn't be found. Refresh the page and try again.";

// both actions check admin on the server themselves, so posting to them
// directly doesn't get around the page's check
export async function inviteAdministrator(
  rawEmail: string,
): Promise<AdministratorActionResult> {
  try {
    const caller = await checkCaller();
    if (caller.error !== null) return { error: caller.error };

    // args come straight off the network, so don't trust their types
    const email = typeof rawEmail === "string" ? normalizeEmail(rawEmail) : "";
    if (!isValidEmail(email)) return { error: "Enter a valid email address." };

    // security check, not just nicer copy: Supabase re-sends an invite to an
    // existing unconfirmed user. without this, someone could sign up with a
    // victim's address and their own password, then get promoted to admin here
    const existing = await findExistingAccount(email);
    if (existing) return { error: existing };

    const supabase = getSupabaseAdminClient();
    const origin = (await headers()).get("origin");
    const { data, error } = await supabase.auth.admin.inviteUserByEmail(email, {
      // without it Supabase uses the project's Site URL
      redirectTo: origin ? `${origin}/accept-invite` : undefined,
    });
    if (error) {
      // the message can quote the address, so only log the code
      Logger.error(`Error inviting administrator (${error.code})`);
      return { error: inviteErrorCopy(error.code) };
    }

    // the signup trigger already made the users row, always as a non-admin
    const userId = data.user.id;
    const promoted = await supabase
      .from("users")
      .update({ is_admin: true })
      .eq("userid", userId)
      .select("userid");
    if (promoted.error || promoted.data.length !== 1) {
      Logger.error(
        `Error promoting invited administrator: ${promoted.error?.message ?? "no users row"} (${promoted.error?.code})`,
      );
      // otherwise the emailed link would open a chef account, and the
      // leftover row would block inviting them again
      const { error: deleteError } =
        await supabase.auth.admin.deleteUser(userId);
      if (deleteError) {
        Logger.error(
          `Error deleting failed invite ${userId}: ${deleteError.message} (${deleteError.code})`,
        );
      }
      return { error: INVITE_FAILED };
    }

    revalidateAdminPages();
    return { error: null };
  } catch (error) {
    logUnexpected("inviting", error);
    return { error: INVITE_FAILED };
  }
}

// only takes admin access away. the account stays, since their reservations
// and history belong to it. callers can't remove themselves, so there's always
// at least one admin left
export async function removeAdministrator(
  rawUserId: string,
): Promise<AdministratorActionResult> {
  try {
    const caller = await checkCaller();
    if (caller.error !== null) return { error: caller.error };

    // uuids match in any case in the database, so lowercase before comparing
    const userId = parseAccountId(rawUserId)?.toLowerCase();
    if (!userId) return { error: NOT_FOUND };
    if (userId === caller.userId.toLowerCase()) {
      return { error: "You can't remove yourself as an administrator." };
    }

    const supabase = getSupabaseAdminClient();
    const [userResult, authResult] = await Promise.all([
      supabase
        .from("users")
        .select("is_admin")
        .eq("userid", userId)
        .maybeSingle(),
      supabase.auth.admin.getUserById(userId),
    ]);
    if (userResult.error) {
      Logger.error(
        `Error loading administrator to remove: ${userResult.error.message} (${userResult.error.code})`,
      );
      return { error: REMOVE_FAILED };
    }
    if (!userResult.data?.is_admin) return { error: NOT_FOUND };

    if (authResult.error) {
      Logger.error(
        `Error checking administrator to remove: ${authResult.error.message} (${authResult.error.code})`,
      );
      return { error: REMOVE_FAILED };
    }
    if (!authResult.data.user.email_confirmed_at) {
      return {
        error: "This invite is still pending, so it can't be removed yet.",
      };
    }

    const { data, error } = await supabase
      .from("users")
      .update({ is_admin: false })
      .eq("userid", userId)
      .eq("is_admin", true)
      .select("userid");
    if (error) {
      Logger.error(
        `Error removing administrator: ${error.message} (${error.code})`,
      );
      return { error: REMOVE_FAILED };
    }
    // another admin removed them in the meantime
    if (data.length === 0) return { error: NOT_FOUND };

    revalidateAdminPages();
    return { error: null };
  } catch (error) {
    logUnexpected("removing", error);
    return { error: REMOVE_FAILED };
  }
}

async function checkCaller(): Promise<
  { error: string } | { error: null; userId: string }
> {
  const account = await getAccount();
  if (!account) return { error: "Sign in again to manage administrators." };
  if (!account.isAdmin) {
    return { error: "Only admins can manage administrators." };
  }
  return { error: null, userId: account.userId };
}

// why this email can't be invited, or null when nobody has it. throws when the
// lookup fails, so an invite never goes out unchecked
async function findExistingAccount(email: string): Promise<string | null> {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("users")
    .select("userid, is_admin")
    .eq("email", email)
    .limit(1);
  if (error) {
    throw new Error(`Unable to check for an existing account (${error.code})`);
  }

  const user = data[0];
  if (!user) return null;
  if (!user.is_admin) return "This email already has a chef account.";

  const authResult = await supabase.auth.admin.getUserById(user.userid);
  if (authResult.error) {
    // refused either way; the list also shows them as active in this case
    Logger.error(
      `Error checking administrator status: ${authResult.error.message} (${authResult.error.code})`,
    );
  } else if (!authResult.data.user.email_confirmed_at) {
    return "An invite to this email is already pending.";
  }
  return "This person is already an administrator.";
}

function inviteErrorCopy(code: string | undefined) {
  switch (code) {
    case "user_already_exists":
    case "email_exists":
      return "This email already has an account.";
    case "email_address_invalid":
      return "Enter a valid email address.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many invites were sent recently. Wait a while, then try again.";
    default:
      return INVITE_FAILED;
  }
}

function revalidateAdminPages() {
  revalidatePath("/admin/administrators");
  revalidatePath("/admin/users");
}

function logUnexpected(doing: string, error: unknown) {
  Logger.error(
    `Error ${doing} administrator: ${error instanceof Error ? error.message : "unknown"}`,
  );
}

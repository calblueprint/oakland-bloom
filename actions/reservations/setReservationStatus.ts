"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import { getAccount } from "@/actions/supabase/queries/account";
import {
  findPendingReservationIds,
  notifyReservationDecisions,
} from "@/lib/email/notifyReservationDecisions";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { parseUuid } from "@/lib/uuid";
import Logger from "../logging";

export type AdminDecision = "approved" | "denied";

// approves or denies a pending reservation from /admin/reservations. checks
// admin here and again in the database function, which runs as the caller, so
// posting to this action directly doesn't get a non-admin past either check
export async function setReservationStatus(
  rawId: unknown,
  status: unknown,
): Promise<{ error?: string }> {
  try {
    const account = await getAccount();
    if (!account) return { error: "Sign in again to review reservations." };
    if (!account.isAdmin) {
      return { error: "Only admins can approve or deny reservations." };
    }
    const id = parseUuid(rawId);
    if (!id) {
      return { error: "That reservation couldn't be found. Refresh the page." };
    }
    if (status !== "approved" && status !== "denied") {
      return { error: "Choose approve or deny." };
    }

    const origin = (await headers()).get("origin");
    // read first: afterwards a repeated decision looks the same as a new one
    const toNotify = await findPendingReservationIds([id]);
    const supabase = await getSupabaseServerClient();
    const { error } = await supabase.rpc("set_admin_reservation_status", {
      p_id: id,
      p_status: status,
    });
    if (error) {
      if (error.code === "P0002") {
        return {
          error: "That reservation couldn't be found. Refresh the page.",
        };
      }
      if (error.code === "55000") {
        return {
          error:
            "This reservation was already reviewed or cancelled. Refresh the page.",
        };
      }
      if (error.code === "23P01") {
        return {
          error:
            "An approved reservation already uses one of these amenities at this time.",
        };
      }
      if (error.code === "22023") {
        return { error: "This reservation has already ended." };
      }
      if (error.code === "42501") {
        return { error: "Only admins can approve or deny reservations." };
      }
      Logger.error(
        `Error setting reservation status: ${error.message} (${error.code})`,
      );
      return { error: "Couldn't save this decision. Please try again." };
    }

    // after the response, so a slow email doesn't hold up the page
    if (toNotify.length > 0) {
      after(() => notifyReservationDecisions(toNotify, origin));
    }

    revalidatePath("/admin/reservations");
    revalidatePath("/chef");
    revalidatePath("/chef/reservations");
    return {};
  } catch {
    return { error: "Couldn't save this decision. Please try again." };
  }
}

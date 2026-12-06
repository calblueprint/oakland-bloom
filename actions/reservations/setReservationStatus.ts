"use server";

import { revalidatePath } from "next/cache";
import { getAccount } from "@/actions/supabase/queries/account";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import Logger from "../logging";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type AdminDecision = "approved" | "denied";

// approves or denies a pending reservation from /admin/reservations. checks
// admin here and again in the database function, which runs as the caller, so
// posting to this action directly doesn't get a non-admin past either check
export async function setReservationStatus(
  id: unknown,
  status: unknown,
): Promise<{ error?: string }> {
  try {
    const account = await getAccount();
    if (!account) return { error: "Sign in again to review reservations." };
    if (!account.isAdmin) {
      return { error: "Only admins can approve or deny reservations." };
    }
    if (typeof id !== "string" || !UUID.test(id)) {
      return { error: "That reservation couldn't be found. Refresh the page." };
    }
    if (status !== "approved" && status !== "denied") {
      return { error: "Choose approve or deny." };
    }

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

    revalidatePath("/admin/reservations");
    revalidatePath("/chef");
    revalidatePath("/chef/reservations");
    return {};
  } catch {
    return { error: "Couldn't save this decision. Please try again." };
  }
}

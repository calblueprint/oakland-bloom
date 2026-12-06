"use server";

import type { BookingResult } from "@/lib/bookingRequest";
import { revalidatePath } from "next/cache";
import { getAccount } from "@/actions/supabase/queries/account";
import { validateBookingRequest } from "@/lib/bookingRequest";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function createBookingRequest(
  raw: unknown,
): Promise<BookingResult> {
  try {
    const account = await getAccount();
    if (!account)
      return { error: "Sign in again before requesting a reservation." };
    if (!account.isAdmin && account.status !== "approved")
      return {
        error: "Your account must be approved before requesting a reservation.",
      };
    const parsed = validateBookingRequest(raw);
    if (parsed.errors)
      return {
        error: "Check the highlighted reservation details.",
        fields: parsed.errors,
      };
    const request = parsed.data;
    // The RPC checks availability atomically and recognizes saved request IDs
    // before checking the clock or overlaps, so a lost response is safe to retry.
    const supabase = await getSupabaseServerClient();
    const { data, error } = await supabase.rpc("create_booking_request", {
      p_id: request.requestId,
      p_title: request.title,
      p_amenities: request.amenities,
      p_start: request.start,
      p_end: request.end,
      p_num_people: request.numPeople,
      p_additional_contacts: request.additionalContacts,
    });
    if (error || !data) {
      if (error?.code === "23P01")
        return {
          error:
            "Availability changed. One of the selected amenities is now occupied. Choose another time.",
        };
      if (error?.code === "42501")
        return {
          error: "Sign in with an approved account to request a reservation.",
        };
      if (error?.code === "22023")
        return {
          error:
            "Check the reservation details and select an available half-hour range.",
        };
      return { error: "Your request could not be saved. Please try again." };
    }
    revalidatePath("/admin");
    revalidatePath("/admin/reservations");
    revalidatePath("/chef");
    revalidatePath("/chef/reservations");
    return { id: data };
  } catch {
    return {
      error:
        "Unable to verify availability or save your request. Your details are preserved; please try again.",
    };
  }
}

export async function editChefReservation(
  booking: import("@/types/reservations").CalendarReservation,
  raw: unknown,
): Promise<BookingResult> {
  const parsed = validateBookingRequest(raw);
  if (parsed.errors)
    return {
      error: "Check the highlighted reservation details.",
      fields: parsed.errors,
    };
  const r = parsed.data;
  const db = await getSupabaseServerClient();
  const { data, error } = await db.rpc("edit_chef_reservation", {
    p_id: booking.id,
    p_expected: {
      title: booking.title,
      approval_status: booking.approval_status,
      amenities: booking.amenities,
      num_people: booking.num_people,
      additional_contacts: booking.additional_contacts,
      start_time: booking.start_time,
      end_time: booking.end_time,
    },
    p_changes: {
      title: r.title,
      start_time: r.start,
      end_time: r.end,
      amenities: r.amenities,
      num_people: r.numPeople,
      additional_contacts: r.additionalContacts,
    },
  });
  if (error || !data)
    return {
      error:
        error?.code === "23P01"
          ? "Your selected amenities are unavailable for that time."
          : "Unable to update this reservation. Refresh and try again.",
    };
  revalidatePath("/chef");
  revalidatePath("/chef/reservations");
  revalidatePath("/admin");
  revalidatePath("/admin/reservations");
  return { id: data };
}

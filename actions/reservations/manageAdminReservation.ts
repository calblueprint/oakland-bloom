"use server";

import type { BookingResult } from "@/lib/bookingRequest";
import type { CalendarReservation } from "@/types/reservations";
import { revalidatePath } from "next/cache";
import { getAccount } from "@/actions/supabase/queries/account";
import { validateBookingRequest } from "@/lib/bookingRequest";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function manageAdminReservation(
  booking: CalendarReservation,
  operation: { type: "cancel" } | { type: "edit"; details: unknown },
): Promise<BookingResult> {
  try {
    const account = await getAccount();
    if (!account?.isAdmin) return { error: "Admin access is required." };

    const expected = {
      title: booking.title,
      start_time: booking.start_time,
      end_time: booking.end_time,
      amenities: booking.amenities,
      num_people: booking.num_people,
      additional_contacts: booking.additional_contacts,
      approval_status: booking.approval_status,
    };

    let changes;
    if (operation.type === "edit") {
      const parsed = validateBookingRequest(operation.details);
      if (parsed.errors) {
        return {
          error: "Check the highlighted reservation details.",
          fields: parsed.errors,
        };
      }
      const request = parsed.data;
      changes = {
        title: request.title,
        start_time: request.start,
        end_time: request.end,
        amenities: request.amenities,
        num_people: request.numPeople,
        additional_contacts: request.additionalContacts,
      };
    } else if (operation.type !== "cancel") {
      return { error: "Choose a reservation action." };
    }

    const supabase = await getSupabaseServerClient();
    const { data, error } = await supabase.rpc("manage_admin_reservation", {
      p_id: booking.id,
      p_expected: expected,
      ...(changes ? { p_changes: changes } : {}),
    });

    if (error || !data) {
      switch (error?.code) {
        case "42501":
          return { error: "Admin access is required." };
        case "23P01":
          return {
            error:
              "One or more selected amenities are already booked. Choose another time or amenity.",
          };
        case "P0002":
        case "55000":
          return {
            error:
              "This reservation changed. Refresh the calendar before trying again.",
          };
        case "22023":
          return {
            error:
              "Only future pending or approved reservations can be changed. Check the reservation time.",
          };
        default:
          return {
            error: "The reservation could not be changed. Please try again.",
          };
      }
    }

    revalidatePath("/admin");
    revalidatePath("/admin/statistics");
    revalidatePath("/admin/statistics/chefs/[chefId]", "page");
    revalidatePath("/chef");
    revalidatePath("/chef/reservations");
    return { id: data };
  } catch {
    return { error: "The reservation could not be changed. Please try again." };
  }
}

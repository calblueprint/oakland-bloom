"use server";

import type { BookingResult } from "@/lib/bookingRequest";
import type { AdminCalendarReservation } from "@/types/reservations";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import { getAccount } from "@/actions/supabase/queries/account";
import { validateBookingRequest } from "@/lib/bookingRequest";
import {
  findPendingReservationIds,
  notifyReservationDecisions,
} from "@/lib/email/notifyReservationDecisions";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { parseUuid } from "@/lib/uuid";

export async function manageAdminReservation(
  booking: AdminCalendarReservation,
  operation:
    | { type: "cancel" | "approve" }
    | { type: "resolve"; decline: string[] }
    | { type: "edit"; details: unknown; chefId: string },
): Promise<BookingResult> {
  try {
    const account = await getAccount();
    if (!account?.isAdmin) return { error: "Admin access is required." };

    const expected = {
      ...(operation.type === "resolve"
        ? { decline: [...operation.decline].sort() }
        : {}),
      user: booking.chef.id,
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
    } else if (
      operation.type !== "cancel" &&
      operation.type !== "approve" &&
      operation.type !== "resolve"
    ) {
      return { error: "Choose a reservation action." };
    }

    // only these two decide a request. a kept booking may already be approved,
    // so its chef isn't emailed again
    const decided =
      operation.type === "approve"
        ? [booking.id]
        : operation.type === "resolve"
          ? [booking.id, ...operation.decline]
          : [];
    const origin = (await headers()).get("origin");
    const toNotify = await findPendingReservationIds(
      decided.map(parseUuid).filter(id => id !== null),
    );

    const supabase = await getSupabaseServerClient();
    const { data, error } = await supabase.rpc("write_admin_reservation", {
      p_id: booking.id,
      p_expected: expected,
      p_changes: changes ?? null,
      p_operation: operation.type,
      p_chef:
        operation.type === "edit" && operation.chefId !== booking.chef.id
          ? operation.chefId
          : null,
    });

    if (error || !data) {
      switch (error?.code) {
        case "42501":
          return {
            error: "Admin access and an eligible chef account are required.",
          };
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
              "Check the reservation status and details. Choose half-hour slots between 9 AM and 6 PM.",
          };
        default:
          return {
            error: "The reservation could not be changed. Please try again.",
          };
      }
    }

    // after the response, so a slow email doesn't hold up the calendar
    if (toNotify.length > 0) {
      after(() => notifyReservationDecisions(toNotify, origin));
    }

    revalidateReservationViews();
    return { id: data };
  } catch {
    return { error: "The reservation could not be changed. Please try again." };
  }
}

export async function bookForChef(
  raw: unknown,
  chefId: string,
): Promise<BookingResult> {
  try {
    const account = await getAccount();
    if (!account?.isAdmin || !chefId) {
      return {
        error: "Admin access and an eligible chef account are required.",
      };
    }
    const parsed = validateBookingRequest(raw);
    if (parsed.errors) {
      return {
        error: "Check the highlighted reservation details.",
        fields: parsed.errors,
      };
    }
    const request = parsed.data;
    const supabase = await getSupabaseServerClient();
    const { data, error } = await supabase.rpc("save_booking_request", {
      p_id: request.requestId,
      p_title: request.title,
      p_amenities: request.amenities,
      p_start: request.start,
      p_end: request.end,
      p_num_people: request.numPeople,
      p_additional_contacts: request.additionalContacts,
      p_chef: chefId,
    });
    if (error || !data) {
      switch (error?.code) {
        case "42501":
          return {
            error: "Admin access and an eligible chef account are required.",
          };
        case "23P01":
          return {
            error:
              "One or more selected amenities are already booked. Choose another time or amenity.",
          };
        case "22023":
          return {
            error:
              "Check the reservation details and choose half-hour slots between 9 AM and 6 PM.",
          };
        default:
          return {
            error: "The reservation could not be booked. Please try again.",
          };
      }
    }
    revalidateReservationViews();
    return { id: data };
  } catch {
    return { error: "The reservation could not be booked. Please try again." };
  }
}

function revalidateReservationViews() {
  revalidatePath("/admin");
  revalidatePath("/admin/reservations");
  revalidatePath("/admin/statistics");
  revalidatePath("/admin/statistics/chefs/[chefId]", "page");
  revalidatePath("/chef");
  revalidatePath("/chef/reservations");
}

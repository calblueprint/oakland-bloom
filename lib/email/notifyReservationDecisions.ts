import "server-only";
import Logger from "@/actions/logging";
import { reservationHref } from "@/lib/reservationLink";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { isEmailConfigured, sendEmail } from "./brevo";
import { reservationDecisionEmail } from "./reservationDecision";

// both functions use the service role, so call them only after checking the
// caller is an admin. neither throws: email must never break a decision

// which of these are still waiting on a decision. read before saving one, so
// repeating a decision that already went through doesn't email the chef again
export async function findPendingReservationIds(
  ids: string[],
): Promise<string[]> {
  if (ids.length === 0) return [];
  try {
    const { data, error } = await getSupabaseAdminClient()
      .from("booking_event")
      .select("id")
      .in("id", ids)
      .eq("approval_status", "pending");
    if (error) throw new Error(`${error.message} (${error.code})`);
    return data.map(booking => booking.id);
  } catch (error) {
    Logger.error(`Error checking pending reservations: ${messageOf(error)}`);
    // a possible repeat email is better than a chef never hearing back
    return ids;
  }
}

// emails each booking's chef about its saved status
export async function notifyReservationDecisions(
  ids: string[],
  origin: string | null,
): Promise<void> {
  if (ids.length === 0) return;
  try {
    if (!isEmailConfigured()) {
      Logger.error("Reservation emails not sent: Brevo is not configured");
      return;
    }
    const { data, error } = await getSupabaseAdminClient()
      .from("booking_event")
      .select(
        "id, title, amenities, start_time, end_time, num_people, approval_status, chef:users!booking_event_user_fkey(name, email)",
      )
      .in("id", ids);
    if (error) throw new Error(`${error.message} (${error.code})`);

    await Promise.all(
      data.map(async ({ id, chef, approval_status: decision, ...booking }) => {
        // cancelled or edited since: the decision no longer stands
        if (decision !== "approved" && decision !== "denied") return;
        try {
          if (!chef?.email) throw new Error("chef has no email");
          await sendEmail({
            to: { email: chef.email, name: chef.name.trim() },
            ...reservationDecisionEmail({
              decision,
              chefName: chef.name,
              title: booking.title,
              start_time: booking.start_time,
              end_time: booking.end_time,
              amenities: booking.amenities,
              numPeople: booking.num_people,
              reservationsUrl: origin
                ? `${origin}${reservationHref("/chef/reservations", id)}`
                : null,
            }),
          });
        } catch (sendError) {
          Logger.error(
            `Error emailing reservation decision ${id}: ${messageOf(sendError)}`,
          );
        }
      }),
    );
  } catch (error) {
    Logger.error(`Error sending reservation emails: ${messageOf(error)}`);
  }
}

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : "unknown";
}

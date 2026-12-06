import "server-only";
import type {
  AdminReservation,
  CalendarReservation,
  OccupiedPeriod,
} from "@/types/reservations";
import { getAccount } from "@/actions/supabase/queries/account";
import { isValidCalendarRange } from "@/lib/calendarRange";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/supabase/getUser";
import { getSupabaseServerClient } from "@/lib/supabase/server";

// reads for the booking_event table, kept together so the columns chefs can
// see are decided in one place

/** The signed-in chef's own bookings, oldest first, using their auth cookies. */
export async function getChefReservations(): Promise<CalendarReservation[]> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Sign in to view your reservations.");

  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("booking_event")
    .select(
      "id, title, amenities, amenity, start_time, end_time, num_people, approval_status, additional_contacts",
    )
    .eq("user", user.id)
    // a cancelled request is withdrawn, so it isn't shown anywhere (unlike a
    // denied one, which the chef should still see)
    .neq("approval_status", "cancelled")
    .order("start_time", { ascending: true })
    .order("id", { ascending: true });

  if (error) {
    throw new Error("Unable to load chef reservations.", { cause: error });
  }
  return data ?? [];
}

/** Every chef's bookings with their contact details, for admins only. */
export async function getAllReservations(): Promise<AdminReservation[]> {
  // RLS only lets chefs read their own bookings and user rows, so this reads
  // with the service role. check the caller here rather than trusting the page
  const account = await getAccount();
  if (!account?.isAdmin) throw new Error("Only admins can view reservations.");

  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("booking_event")
    .select(
      "id, title, amenities, amenity, start_time, end_time, num_people, approval_status, additional_contacts, owner:users!booking_event_user_fkey(email, phone)",
    )
    // withdrawn requests aren't shown anywhere, same as on the chef side
    .neq("approval_status", "cancelled")
    .order("start_time", { ascending: true })
    .order("id", { ascending: true });

  if (error) {
    throw new Error("Unable to load reservations.", { cause: error });
  }
  return (data ?? []).map(({ owner, ...reservation }) => ({
    ...reservation,
    owner: { email: owner?.email ?? "", phone: owner?.phone ?? "" },
  }));
}

/** Other chefs' approved bookings in a range, as amenity + times only. */
export async function getOccupiedPeriods(
  start: string,
  end: string,
): Promise<OccupiedPeriod[]> {
  if (!isValidCalendarRange(start, end))
    throw new Error("Invalid calendar range.");
  const supabase = await getSupabaseServerClient();
  // This RPC never returns another chef's underlying booking records.
  const { data, error } = await supabase.rpc("get_calendar_occupied_periods", {
    p_start: start,
    p_end: end,
  });
  if (error) throw new Error("Unable to load availability.", { cause: error });
  return (data ?? []).map(row => ({
    amenity: row.amenity,
    start_time: row.start_time,
    end_time: row.end_time,
  }));
}

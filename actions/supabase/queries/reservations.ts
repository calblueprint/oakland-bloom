import "server-only";
import type {
  AdminCalendarReservation,
  AdminReservation,
  CalendarReservation,
  OccupiedPeriod,
} from "@/types/reservations";
import { isValidCalendarRange } from "@/lib/calendarRange";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/supabase/getUser";
import { getSupabaseServerClient } from "@/lib/supabase/server";

// reads for the booking_event table, kept together so the columns chefs and
// admins can see are decided in one place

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

const ADMIN_RESERVATION_COLUMNS =
  'id, title, amenities, amenity, start_time, end_time, num_people, approval_status, additional_contacts, "user"';

// every chef's pending, approved and denied bookings that haven't ended yet,
// soonest first, with the owner's email and phone. RLS only lets users read
// their own rows, so this uses the service role. call it only after checking
// the caller is an admin
export async function getAdminReservations(): Promise<AdminReservation[]> {
  const bookingsResult = await getSupabaseAdminClient()
    .from("booking_event")
    .select(ADMIN_RESERVATION_COLUMNS)
    .in("approval_status", ["pending", "approved", "denied"])
    .gte("end_time", new Date().toISOString())
    .order("start_time", { ascending: true })
    .order("id", { ascending: true });
  if (bookingsResult.error) {
    throw new Error("Unable to load reservations.", {
      cause: bookingsResult.error,
    });
  }
  return withOwners(bookingsResult.data);
}

// one booking by id, past or upcoming, for links from usage statistics.
// null if it doesn't exist or was cancelled. same admin-only rule as above
export async function getAdminReservation(
  id: string,
): Promise<AdminReservation | null> {
  const bookingResult = await getSupabaseAdminClient()
    .from("booking_event")
    .select(ADMIN_RESERVATION_COLUMNS)
    .eq("id", id)
    .in("approval_status", ["pending", "approved", "denied"])
    .maybeSingle();
  if (bookingResult.error) {
    throw new Error("Unable to load reservation.", {
      cause: bookingResult.error,
    });
  }
  if (!bookingResult.data) return null;
  const [reservation] = await withOwners([bookingResult.data]);
  return reservation;
}

// adds each booking owner's email and phone, looked up in one query
async function withOwners<
  Row extends Omit<AdminReservation, "owner"> & { user: string },
>(rows: Row[]): Promise<AdminReservation[]> {
  if (rows.length === 0) return [];

  const usersResult = await getSupabaseAdminClient()
    .from("users")
    .select("userid, email, phone")
    .in("userid", [...new Set(rows.map(row => row.user))]);
  if (usersResult.error) {
    throw new Error("Unable to load reservation owners.", {
      cause: usersResult.error,
    });
  }

  const owners = new Map(usersResult.data.map(user => [user.userid, user]));
  return rows.map(({ user, ...reservation }) => {
    const owner = owners.get(user);
    return {
      ...reservation,
      owner: { email: owner?.email ?? "", phone: owner?.phone ?? "" },
    };
  });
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

export async function getAdminCalendarReservations(
  supabase: ReturnType<typeof getSupabaseAdminClient>,
): Promise<AdminCalendarReservation[]> {
  const reservations: AdminCalendarReservation[] = [];
  const pageSize = 500;
  let lastId: string | undefined;
  while (true) {
    const query = supabase
      .from("booking_event")
      .select(
        "id, user, title, amenities, amenity, start_time, end_time, num_people, approval_status, additional_contacts, chef:users!booking_event_user_fkey(name, email, phone)",
      )
      .in("approval_status", ["approved", "pending"])
      .order("id")
      .limit(pageSize);
    if (lastId) query.gt("id", lastId);
    const { data, error } = await query;
    if (error) {
      throw new Error("Unable to load the admin calendar.", { cause: error });
    }

    for (const { chef, user, ...booking } of data) {
      reservations.push({
        ...booking,
        chef: {
          id: user,
          name: chef?.name.trim() || "Unknown chef",
          email: chef?.email ?? "",
          phone: chef?.phone ?? "",
        },
      });
    }

    if (data.length < pageSize) return reservations;
    lastId = data.at(-1)?.id;
  }
}

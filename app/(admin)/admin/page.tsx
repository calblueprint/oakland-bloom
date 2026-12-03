import "server-only";
import type {
  AdminCalendarReservation,
  CalendarChef,
} from "@/types/reservations";
import { Instrument_Sans } from "next/font/google";
import { redirect } from "next/navigation";
import { getAccount } from "@/actions/supabase/queries/account";
import { AdminCalendar } from "@/components/calendar/AdminCalendar/AdminCalendar";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export default async function AdminHome() {
  const account = await getAccount();
  if (!account) redirect("/login");
  if (!account.isAdmin) redirect(account.homePath);

  const supabase = getSupabaseAdminClient();
  const [reservations, chefs] = await Promise.all([
    getAdminCalendarReservations(supabase),
    getCalendarChefs(supabase),
  ]);

  return (
    <div className={instrumentSans.className}>
      <AdminCalendar reservations={reservations} chefs={chefs} />
    </div>
  );
}

async function getAdminCalendarReservations(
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

async function getCalendarChefs(
  supabase: ReturnType<typeof getSupabaseAdminClient>,
): Promise<CalendarChef[]> {
  const chefs: CalendarChef[] = [];
  const pageSize = 500;
  let lastId: string | undefined;
  while (true) {
    const query = supabase
      .from("users")
      .select("userid, name, email")
      .eq("is_admin", false)
      .eq("is_approved", true)
      .order("userid")
      .limit(pageSize);
    if (lastId) query.gt("userid", lastId);
    const { data, error } = await query;
    if (error)
      throw new Error("Unable to load chefs for booking.", { cause: error });
    chefs.push(
      ...data.map(row => ({
        id: row.userid,
        name: row.name,
        email: row.email ?? "",
      })),
    );
    if (data.length < pageSize)
      return chefs.sort((a, b) => a.name.localeCompare(b.name));
    lastId = data.at(-1)?.userid;
  }
}

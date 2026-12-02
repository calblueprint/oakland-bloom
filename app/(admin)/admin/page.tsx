import "server-only";
import type { AdminCalendarReservation } from "@/types/reservations";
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
  const reservations = await getAdminCalendarReservations();

  return (
    <div className={instrumentSans.className}>
      <AdminCalendar reservations={reservations} />
    </div>
  );
}

async function getAdminCalendarReservations(): Promise<
  AdminCalendarReservation[]
> {
  const account = await getAccount();
  if (!account) redirect("/login");
  if (!account.isAdmin) redirect(account.homePath);

  const supabase = getSupabaseAdminClient();
  const reservations: AdminCalendarReservation[] = [];
  const pageSize = 500;
  let lastId: string | undefined;
  while (true) {
    const query = supabase
      .from("booking_event")
      .select(
        "id, title, amenities, amenity, start_time, end_time, num_people, approval_status, additional_contacts, chef:users!booking_event_user_fkey(name, email, phone)",
      )
      .in("approval_status", ["approved", "pending"])
      .order("id")
      .limit(pageSize);
    if (lastId) query.gt("id", lastId);
    const { data, error } = await query;
    if (error) {
      throw new Error("Unable to load the admin calendar.", { cause: error });
    }

    for (const { chef, ...booking } of data) {
      reservations.push({
        ...booking,
        chef: {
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

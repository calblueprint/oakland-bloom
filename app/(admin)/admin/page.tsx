import "server-only";
import { Instrument_Sans } from "next/font/google";
import { redirect } from "next/navigation";
import { getAccount } from "@/actions/supabase/queries/account";
import { getCalendarChefs } from "@/actions/supabase/queries/calendarChefs";
import { getAdminCalendarReservations } from "@/actions/supabase/queries/reservations";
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

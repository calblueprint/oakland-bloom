import { Instrument_Sans } from "next/font/google";
import { redirect } from "next/navigation";
import { getAccount } from "@/actions/supabase/queries/account";
import { getAdminCalendarReservations } from "@/actions/supabase/queries/reservations";
import { ReservationRequests } from "@/components/calendar/AdminCalendar/ReservationRequests";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

const font = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});
export default async function RequestsPage() {
  const account = await getAccount();
  if (!account) redirect("/login");
  if (!account.isAdmin) redirect(account.homePath);
  const reservations = await getAdminCalendarReservations(
    getSupabaseAdminClient(),
  );
  return (
    <main className={font.className}>
      <ReservationRequests reservations={reservations} />
    </main>
  );
}

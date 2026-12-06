import { Instrument_Sans } from "next/font/google";
import { redirect } from "next/navigation";
import { getAccount } from "@/actions/supabase/queries/account";
import { getCalendarChefs } from "@/actions/supabase/queries/calendarChefs";
import { getChefReservations } from "@/actions/supabase/queries/reservations";
import { ReservationExperience } from "@/components/calendar/ReservationExperience/ReservationExperience";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

// Chef's HOMEPAGE: the kitchen reservation calendar. chef/layout.tsx adds the
// sidebar and (main)/layout.tsx has already checked the account is approved
export default async function ChefHome() {
  const [account, reservations] = await Promise.all([
    getAccount(),
    getChefReservations(),
  ]);
  if (!account) redirect("/login");

  const db = await getSupabaseServerClient();
  const [directory, { data: conflicts }] = await Promise.all([
    getCalendarChefs(getSupabaseAdminClient()),
    db.rpc("chef_calendar_conflicts"),
  ]);
  return (
    <div className={instrumentSans.className}>
      <ReservationExperience
        directory={directory}
        conflictIds={conflicts ?? []}
        reservations={reservations}
        contact={{
          name:
            [account.saved.firstName, account.saved.lastName]
              .filter(Boolean)
              .join(" ") || "Chef",
          email: account.email,
        }}
      />
    </div>
  );
}

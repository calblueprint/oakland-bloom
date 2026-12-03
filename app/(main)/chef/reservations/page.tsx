import { cache } from "react";
import { getAccount } from "@/actions/supabase/queries/account";
import { getChefReservations } from "@/actions/supabase/queries/reservations";
import ReservationTabs from "./ReservationTabs";

const getRequestTime = cache(Date.now);

// loads the signed-in chef's saved reservations on the server; the tabs that
// filter them need client state, so they live in ReservationTabs
export default async function ReservationsPage() {
  // both cached per request; (main)/layout.tsx has already checked the account
  const [reservations, account] = await Promise.all([
    getChefReservations(),
    getAccount(),
  ]);
  return (
    <ReservationTabs
      reservations={reservations}
      asOf={getRequestTime()}
      owner={{
        email: account?.email ?? "",
        phone: account?.saved.phone ?? "",
      }}
    />
  );
}

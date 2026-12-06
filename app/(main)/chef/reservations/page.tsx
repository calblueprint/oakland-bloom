import { cache } from "react";
import { getAccount } from "@/actions/supabase/queries/account";
import { getChefReservations } from "@/actions/supabase/queries/reservations";
import { parseReservationId } from "@/lib/reservationLink";
import ReservationTabs from "./ReservationTabs";

const getRequestTime = cache(Date.now);

// loads the signed-in chef's saved reservations on the server; the tabs that
// filter them need client state, so they live in ReservationTabs.
// ?reservation=<id> opens that reservation's details panel, e.g. from a
// session card on the usage statistics page
export default async function ReservationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // both cached per request; (main)/layout.tsx has already checked the account
  const [reservations, account, params] = await Promise.all([
    getChefReservations(),
    getAccount(),
    searchParams,
  ]);
  return (
    <ReservationTabs
      reservations={reservations}
      asOf={getRequestTime()}
      initialId={parseReservationId(params.reservation)}
      owner={{
        email: account?.email ?? "",
        phone: account?.saved.phone ?? "",
      }}
    />
  );
}

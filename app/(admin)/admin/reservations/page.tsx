import { Instrument_Sans } from "next/font/google";
import { redirect } from "next/navigation";
import { getAccount } from "@/actions/supabase/queries/account";
import {
  getAdminReservation,
  getAdminReservations,
} from "@/actions/supabase/queries/reservations";
import { parseReservationId } from "@/lib/reservationLink";
import ReservationTabs from "./ReservationTabs";
import { PageContainer } from "./styles";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
});

// ?reservation=<id> opens that reservation's details panel, e.g. from a
// session card on a chef's usage statistics page
export default async function AdminReservationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // the (admin) layout checks this too, but pages render alongside layouts,
  // so check here before reading any reservations
  const admin = await getAccount();
  if (!admin?.isAdmin) redirect(admin ? admin.homePath : "/login");

  const [reservations, params] = await Promise.all([
    getAdminReservations(),
    searchParams,
  ]);
  const initialId = parseReservationId(params.reservation);

  // the list only has upcoming bookings, but session cards link to past ones,
  // so load the linked booking on its own when it isn't already listed
  if (initialId && !reservations.some(r => r.id === initialId)) {
    const linked = await getAdminReservation(initialId);
    if (linked) reservations.push(linked);
  }

  return (
    <PageContainer className={instrumentSans.className}>
      <ReservationTabs reservations={reservations} initialId={initialId} />
    </PageContainer>
  );
}

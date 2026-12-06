import { Instrument_Sans } from "next/font/google";
import { getAllReservations } from "@/actions/supabase/queries/reservations";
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
  const [reservations, params] = await Promise.all([
    getAllReservations(),
    searchParams,
  ]);

  return (
    <PageContainer className={instrumentSans.className}>
      <ReservationTabs
        reservations={reservations}
        initialId={parseReservationId(params.reservation)}
      />
    </PageContainer>
  );
}

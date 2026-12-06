import { Instrument_Sans } from "next/font/google";
import { redirect } from "next/navigation";
import { getAccount } from "@/actions/supabase/queries/account";
import { getAdminReservations } from "@/actions/supabase/queries/reservations";
import ReservationTabs from "./ReservationTabs";
import { PageContainer } from "./styles";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
});

export default async function AdminReservationsPage() {
  // the (admin) layout checks this too, but pages render alongside layouts,
  // so check here before reading any reservations
  const admin = await getAccount();
  if (!admin?.isAdmin) redirect(admin ? admin.homePath : "/login");

  const reservations = await getAdminReservations();

  return (
    <PageContainer className={instrumentSans.className}>
      <ReservationTabs reservations={reservations} />
    </PageContainer>
  );
}

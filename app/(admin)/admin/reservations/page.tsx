import { Instrument_Sans } from "next/font/google";
import ReservationTabs from "./ReservationTabs";
import { PageContainer } from "./styles";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
});

export default function AdminReservationsPage() {
  return (
    <PageContainer className={instrumentSans.className}>
      <ReservationTabs />
    </PageContainer>
  );
}

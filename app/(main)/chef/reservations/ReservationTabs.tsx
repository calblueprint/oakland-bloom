"use client";

import type { CalendarReservation } from "@/types/reservations";
import { useCallback, useEffect, useState } from "react";
import { Instrument_Sans } from "next/font/google";
import { useRouter } from "next/navigation";
import { ReservationCard } from "@/components/ReservationCard/ReservationCard";
import {
  ReservationDetails,
  ReservationOwner,
} from "@/components/ReservationDetails/ReservationDetails";
import { ReservationList } from "@/components/ReservationList/ReservationList";
import {
  Layout,
  ListColumn,
  Notice,
  PageContainer,
  PageSubtitle,
  PageTitle,
  TabButton,
  TabContainer,
} from "./styles";

// defining font
const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument-sans",
});

export default function ReservationTabs({
  reservations,
  owner,
  asOf,
  initialId,
}: {
  reservations: CalendarReservation[];
  owner: ReservationOwner;
  asOf: number;
  // a reservation to open on arrival, from ?reservation=<id>
  initialId: string | null;
}) {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    refresh();
    const timer = window.setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  const linked = reservations.find(r => r.id === initialId);
  // null picks a tab from the reservations; a linked reservation opens on its
  // own tab so its card is showing
  const [activeTab, setActiveTab] = useState<"upcoming" | "past" | null>(
    linked ? (Date.parse(linked.end_time) <= asOf ? "past" : "upcoming") : null,
  );
  const [lastInteraction, setLastInteraction] = useState(asOf);
  // the card whose details panel is open, if any
  const [selectedId, setSelectedId] = useState<string | null>(
    linked ? linked.id : null,
  );

  // put focus back on the card that opened the panel
  const closeDetails = useCallback(() => {
    const id = selectedId;
    setSelectedId(null);
    if (id) {
      requestAnimationFrame(() =>
        document.getElementById(`reservation-card-${id}`)?.focus(),
      );
    }
  }, [selectedId]);

  // announced after a cancel, since the card and panel both disappear
  const [notice, setNotice] = useState("");
  const onCancelled = useCallback(() => {
    setSelectedId(null);
    setNotice("Reservation cancelled.");
  }, []);

  const showTab = (tab: "upcoming" | "past") => {
    setActiveTab(tab);
    setLastInteraction(Date.now());
    setSelectedId(null);
    setNotice("");
  };

  const now = Math.max(asOf, lastInteraction);
  const hasUpcoming = reservations.some(r => Date.parse(r.end_time) > now);
  const isPast =
    activeTab === null
      ? reservations.length > 0 && !hasUpcoming
      : activeTab === "past";
  const filteredReservations = reservations
    .filter(reservation => Date.parse(reservation.end_time) <= now === isPast)
    .sort((a, b) =>
      isPast
        ? Date.parse(b.start_time) - Date.parse(a.start_time)
        : Date.parse(a.start_time) - Date.parse(b.start_time),
    );
  const selected =
    filteredReservations.find(reservation => reservation.id === selectedId) ??
    null;

  return (
    // makes sure all the elements inherit the same instrument sans font
    <PageContainer className={instrumentSans.className}>
      <PageTitle>Your Reservations</PageTitle>
      <PageSubtitle>View and manage your kitchen reservations.</PageSubtitle>

      <Layout $withDetails={!!selected}>
        <ListColumn>
          <TabContainer>
            <TabButton
              type="button"
              $active={!isPast}
              aria-pressed={!isPast}
              onClick={() => showTab("upcoming")}
            >
              Upcoming
            </TabButton>

            <TabButton
              type="button"
              $active={isPast}
              aria-pressed={isPast}
              onClick={() => showTab("past")}
            >
              Past
            </TabButton>
          </TabContainer>

          {/* always mounted so screen readers hear it */}
          <Notice role="status">{notice}</Notice>

          {filteredReservations.length === 0 ? (
            <p>
              {!reservations.length
                ? "You don't have any reservations yet."
                : !isPast
                  ? "You don't have any upcoming reservations."
                  : "You don't have any past reservations."}
            </p>
          ) : (
            <ReservationList>
              {filteredReservations.map(reservation => (
                <ReservationCard
                  key={reservation.id}
                  reservation={reservation}
                  selected={reservation.id === selectedId}
                  completed={
                    isPast && reservation.approval_status === "approved"
                  }
                  compactStatus={!!selected}
                  onSelect={() => {
                    setNotice("");
                    setSelectedId(id =>
                      id === reservation.id ? null : reservation.id,
                    );
                  }}
                />
              ))}
            </ReservationList>
          )}
        </ListColumn>

        {selected && (
          <ReservationDetails
            key={selected.id}
            reservation={selected}
            owner={owner}
            past={isPast}
            onClose={closeDetails}
            onCancelled={onCancelled}
          />
        )}
      </Layout>
    </PageContainer>
  );
}

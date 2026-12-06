"use client";

import type { AdminReservation } from "@/types/reservations";
import { useState } from "react";
import { AdminReservationCard } from "@/components/AdminReservationCard/AdminReservationCard";
import { AdminReservationDetails } from "@/components/AdminReservationDetails/AdminReservationDetails";
import {
  AdminReservationList,
  EmptyState,
  Header,
  Layout,
  ListColumn,
  PageSubtitle,
  PageTitle,
  ReservationSection,
  TabButton,
  TabContainer,
} from "./styles";

type ReservationStatus = "pending" | "approved" | "denied";

const TABS: readonly ReservationStatus[] = ["pending", "approved", "denied"];

export default function ReservationTabs({
  reservations: initialReservations,
  initialId,
}: {
  reservations: AdminReservation[];
  // a reservation to open on arrival, from ?reservation=<id>
  initialId: string | null;
}) {
  // start on the linked reservation's tab so its card and panel are showing
  const linked = initialReservations.find(r => r.id === initialId);
  const [activeTab, setActiveTab] = useState<ReservationStatus>(
    TABS.find(tab => tab === linked?.approval_status) ?? "pending",
  );
  const [reservations, setReservations] = useState(initialReservations);
  const [selectedId, setSelectedId] = useState<string | null>(
    linked ? linked.id : null,
  );
  const filteredReservations = reservations.filter(
    reservation => reservation.approval_status === activeTab,
  );
  const selectedReservation =
    filteredReservations.find(reservation => reservation.id === selectedId) ??
    null;
  const handleSelect = (id: string) => {
    setSelectedId(currentId => (currentId === id ? null : id));
  };
  const handleTabChange = (tab: ReservationStatus) => {
    setActiveTab(tab);
    setSelectedId(null);
  };
  // only moves the card on this screen; nothing is saved yet. saving
  // approvals is in the admin calendar PR (#30)
  const handleStatusChange = (id: string, status: "approved" | "denied") => {
    setReservations(currentReservations =>
      currentReservations.map(reservation =>
        reservation.id === id
          ? { ...reservation, approval_status: status }
          : reservation,
      ),
    );

    setSelectedId(null);
  };

  return (
    <Layout $withDetails={selectedReservation !== null}>
      <ListColumn>
        <Header>
          <PageTitle>Reservation Requests</PageTitle>
          <PageSubtitle>
            View and manage kitchen reservation requests.
          </PageSubtitle>
        </Header>

        <ReservationSection>
          <TabContainer>
            <TabButton
              type="button"
              $active={activeTab === "pending"}
              aria-pressed={activeTab === "pending"}
              onClick={() => handleTabChange("pending")}
            >
              Pending
            </TabButton>

            <TabButton
              type="button"
              $active={activeTab === "approved"}
              aria-pressed={activeTab === "approved"}
              onClick={() => handleTabChange("approved")}
            >
              Approved
            </TabButton>

            <TabButton
              type="button"
              $active={activeTab === "denied"}
              aria-pressed={activeTab === "denied"}
              onClick={() => handleTabChange("denied")}
            >
              Denied
            </TabButton>
          </TabContainer>

          <AdminReservationList>
            {filteredReservations.length === 0 ? (
              <EmptyState>
                There are no {activeTab} reservation requests.
              </EmptyState>
            ) : (
              filteredReservations.map(reservation => (
                <AdminReservationCard
                  key={reservation.id}
                  reservation={reservation}
                  selected={reservation.id === selectedId}
                  showActions={selectedId === null}
                  onSelect={() => handleSelect(reservation.id)}
                  onApprove={() =>
                    handleStatusChange(reservation.id, "approved")
                  }
                  onDeny={() => handleStatusChange(reservation.id, "denied")}
                />
              ))
            )}
          </AdminReservationList>
        </ReservationSection>
      </ListColumn>

      {selectedReservation && (
        <AdminReservationDetails
          key={selectedReservation.id}
          reservation={selectedReservation}
          owner={selectedReservation.owner}
          onClose={() => setSelectedId(null)}
          onApprove={() =>
            handleStatusChange(selectedReservation.id, "approved")
          }
          onDeny={() => handleStatusChange(selectedReservation.id, "denied")}
        />
      )}
    </Layout>
  );
}

"use client";

import type { AdminDecision } from "@/actions/reservations/setReservationStatus";
import type { AdminReservation } from "@/types/reservations";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setReservationStatus } from "@/actions/reservations/setReservationStatus";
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
  StatusError,
  StatusNotice,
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
  // router.refresh() sends fresh rows from the server; show those once they land
  const [serverReservations, setServerReservations] =
    useState(initialReservations);
  if (serverReservations !== initialReservations) {
    setServerReservations(initialReservations);
    setReservations(initialReservations);
  }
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
  const router = useRouter();
  const [isSaving, startSaving] = useTransition();
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // moves the card to its new tab straight away, then saves. if the save
  // fails the card goes back to pending and the error is shown
  const handleStatusChange = (id: string, status: AdminDecision) => {
    if (isSaving) return;
    const previous = reservations.find(reservation => reservation.id === id);
    if (!previous || previous.approval_status !== "pending") return;

    const setStatus = (approval_status: AdminReservation["approval_status"]) =>
      setReservations(currentReservations =>
        currentReservations.map(reservation =>
          reservation.id === id
            ? { ...reservation, approval_status }
            : reservation,
        ),
      );

    setError(null);
    setSavingId(id);
    setStatus(status);
    setSelectedId(null);

    startSaving(async () => {
      const result = await setReservationStatus(id, status);
      if (result.error) {
        setStatus(previous.approval_status);
        setError(`${previous.title}: ${result.error}`);
      } else {
        router.refresh();
      }
      setSavingId(null);
    });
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

          {error && <StatusError role="alert">{error}</StatusError>}
          {savingId && !error && (
            <StatusNotice role="status">Saving decision…</StatusNotice>
          )}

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

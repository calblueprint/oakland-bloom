"use client";

import type { AdminCalendarReservation } from "@/types/reservations";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { manageAdminReservation } from "@/actions/reservations/manageAdminReservation";
import { calendarTimeRangeLabel, formatCalendarDate } from "@/lib/calendarTime";
import {
  competingGroup,
  groupCompetingReservations,
} from "@/lib/competingReservations";
import { AmenityChip } from "../AmenityChip/AmenityChip";
import { ConflictReview } from "./ConflictReview";
import css from "./requests.module.css";

export function ReservationRequests({
  reservations,
}: {
  reservations: AdminCalendarReservation[];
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

  const conflicts = useMemo(
    () => groupCompetingReservations(reservations),
    [reservations],
  );
  const groups = useMemo(() => {
    const seen = new Set<string>();
    const result: AdminCalendarReservation[][] = [];
    for (const r of [...reservations].sort(
      (a, b) => Date.parse(a.start_time) - Date.parse(b.start_time),
    )) {
      if (seen.has(r.id)) continue;
      const group = competingGroup(r, conflicts);
      for (const member of group) seen.add(member.id);
      result.push(group);
    }
    return result;
  }, [reservations, conflicts]);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const reviewGroup = groups.find(
    group => group.length > 1 && group.some(r => r.id === reviewId),
  );
  const [expanded, setExpanded] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, submit] = useTransition();
  return (
    <div className={css.page}>
      <h1>Reservation Requests</h1>
      <p role="status">{notice}</p>
      {!groups.length && <p>No reservations to display.</p>}
      {groups.map(group => (
        <section
          key={group[0].id}
          className={css.group}
          data-competing={group.length > 1}
        >
          {group.length > 1 && (
            <h2>ⓘ　{group.length} competing reservations</h2>
          )}
          {group.map(r => (
            <div key={r.id}>
              <button
                className={css.row}
                aria-expanded={expanded === r.id}
                onClick={() => setExpanded(expanded === r.id ? null : r.id)}
              >
                <span className={css.date}>
                  {formatCalendarDate(r.start_time, { weekday: "short" })}
                  <b>{formatCalendarDate(r.start_time, { day: "numeric" })}</b>
                  {formatCalendarDate(r.start_time, {
                    month: "short",
                    year: "numeric",
                  })}
                </span>
                <span className={css.summary}>
                  <small>{r.chef.name}</small>
                  <strong>{r.title}</strong>
                  <span>
                    {calendarTimeRangeLabel(r.start_time, r.end_time)} ·{" "}
                    {r.num_people} {r.num_people === 1 ? "guest" : "guests"}
                  </span>
                  <span className={css.chips}>
                    {r.amenities.map(a => (
                      <AmenityChip key={a} amenity={a} />
                    ))}
                  </span>
                </span>
                <span className={css.badge} data-status={r.approval_status}>
                  {r.approval_status}
                </span>
                <span aria-hidden="true">›</span>
              </button>
              {expanded === r.id && (
                <div className={css.expanded}>
                  {r.chef.email}
                  {group.length === 1 && r.approval_status === "pending" && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        submit(async () => {
                          const res = await manageAdminReservation(r, {
                            type: "approve",
                          });
                          setNotice(res.error ?? "Reservation approved.");
                        })
                      }
                    >
                      Approve request
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
          {group.length > 1 && (
            <footer>
              Shared amenities, overlapping times
              <button onClick={() => setReviewId(group[0].id)}>
                Review conflict
              </button>
            </footer>
          )}
        </section>
      ))}
      {reviewGroup && (
        <ConflictReview
          key={JSON.stringify(reviewGroup)}
          booking={reviewGroup[0]}
          conflicts={conflicts}
          onClose={() => setReviewId(null)}
          onSuccess={() => {
            setReviewId(null);
            setNotice("Reservation conflict resolved.");
          }}
        />
      )}
    </div>
  );
}
